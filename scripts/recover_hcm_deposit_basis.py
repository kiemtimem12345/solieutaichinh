"""Bounded discovery of deposit maturity evidence; no financial writes or PDF uploads."""
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unicodedata

def normalize(text):
    return ''.join(c for c in unicodedata.normalize('NFD', text.lower()) if unicodedata.category(c) != 'Mn').replace('đ', 'd')

def select_pages(text, excluded=()):
    terms = ('tien gui co ky han', 'ky han goc', 'thoi han goc', 'term deposit', 'original maturity', 'remaining maturity', 'rui ro thanh khoan', 'liquidity risk', 'tien gui ngan hang', 'bank deposits', 'maturity analysis', 'cash equivalents', 'phan tich ky han')
    hits = []
    for i, page in enumerate(text.split('\f'), 1):
        if i in excluded:
            continue
        n = normalize(page)
        matched = [t for t in terms if t in n]
        if matched:
            hits.append({'page': i, 'terms': matched, 'score': len(matched)})
    return sorted(hits, key=lambda h: (-h['score'], h['page']))[:12]

def main():
    if '--self-test' in sys.argv:
        assert select_pages('unrelated\fTiền gửi có kỳ hạn\fOriginal maturity', (2,))[0]['page'] == 3
        assert select_pages('nothing') == []
        assert select_pages('Kỳ hạn gốc và tiền gửi có kỳ hạn')[0]['score'] == 2
        print('PASS targeted discovery, Unicode, exclusions')
        return
    source = json.loads(Path('reports/source-audits/HCM-2026Q3-source-recovery-pending.json').read_text())
    ledger = json.loads(Path('reports/source-audits/HCM-2026Q3-visual-exact-vnd-cash-vintage.json').read_text())
    targets = {
        'h1_reviewed': (source['sources']['h1_reviewed'], ledger['source_sha256']['h1'], (15,16,43,48,92,93)),
        'q2_english': ('https://storage.googleapis.com/cweb-p-media/hsc-cweb-2/BCTC_HSC_Q2_2026_ENG_compressed_d69ec9cfd8/BCTC_HSC_Q2_2026_ENG_compressed_d69ec9cfd8.pdf', '20ae4e3b285ab898edb715fdf3ef8ea3d2ec2d03329a8f8986cef3fce2276f4e', ()),
    }
    out = Path('evidence')
    out.mkdir(exist_ok=True)
    results = {}
    with tempfile.TemporaryDirectory() as tmp:
        for key, (url, expected, excluded) in targets.items():
            p = Path(tmp) / (key + '.pdf')
            result = {'url': url, 'expected_sha256': expected, 'excluded_reviewed_pages': list(excluded)}
            results[key] = result
            try:
                subprocess.run(['curl','--fail','--location','--proto','=https','--proto-redir','=https','--connect-timeout','12','--max-time','90','--max-filesize','30000000','--output',str(p),url], check=True, timeout=100)
                b = p.read_bytes()
                if not b.startswith(b'%PDF-'):
                    raise ValueError('Not a PDF')
                digest = hashlib.sha256(b).hexdigest()
                result.update(sha256=digest, bytes=len(b), matches_pinned=(digest == expected if expected else None))
                if expected and digest != expected:
                    raise ValueError('Pinned hash mismatch; separate source vintage review required')
                t = subprocess.check_output(['pdftotext','-layout',str(p),'-'],timeout=60).decode('utf-8',errors='replace')
                hits = select_pages(t, excluded)
                result['text_characters'] = len(t.strip())
                # Last resort for image-only or unusable text layers. Bound the page range
                # to the notes section rather than repeating signed statements.
                if not hits:
                    info = subprocess.check_output(['pdfinfo', str(p)], timeout=20).decode()
                    count = int(re.search(r'^Pages:\s+(\d+)', info, re.M).group(1))
                    result['ocr_attempted'] = True
                    result['page_count'] = count
                    ocr_pages = []
                    for i in range(20, min(count, 65)+1):
                        if i in excluded:
                            continue
                        prefix = str(Path(tmp)/('ocr-'+key+'-'+str(i)))
                        try:
                            subprocess.run(['pdftoppm','-f',str(i),'-l',str(i),'-r','135','-singlefile','-gray','-png',str(p),prefix],check=True,timeout=15,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
                            image = Path(prefix+'.png')
                            page_text = subprocess.check_output(['tesseract',str(image),'stdout','-l','vie+eng','--psm','6'],timeout=20,stderr=subprocess.DEVNULL).decode('utf-8',errors='replace')
                            for h in select_pages(page_text):
                                h['page'] = i
                                h['method'] = 'ocr_candidate_only'
                                ocr_pages.append(h)
                            image.unlink(missing_ok=True)
                        except (subprocess.SubprocessError, OSError) as exc:
                            result.setdefault('ocr_page_errors',[]).append({'page':i,'error':type(exc).__name__})
                    hits = sorted(ocr_pages,key=lambda h:(-h['score'],h['page']))[:12]
                    result['ocr_range'] = [20,min(count,65)]
                result['candidate_pages'] = hits
                # Render only candidates to temporary files to validate renderability.
                # No full PDF, page images or full text uploaded to public repository.
                for h in hits:
                    i = h['page']
                    prefix = str(Path(tmp)/('page-'+key+'-'+str(i)))
                    subprocess.run(['pdftoppm','-f',str(i),'-l',str(i),'-r','130','-singlefile','-png',str(p),prefix],check=True,timeout=30)
                    h['rendered'] = True
                result['status'] = 'candidate_pages_only_not_visually_reviewed' if hits else 'source_recovered_no_candidate_pages'
            except Exception as e:
                result['status'] = 'recovery_failed'
                result['error'] = str(e)[:300]
            finally:
                p.unlink(missing_ok=True)
    manifest = {'ticker':'HCM','period':'2026-Q3','financial_release_eligible':False,'sources':results}
    (out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps(manifest,ensure_ascii=False,indent=2))
    if not any(x['status']=='candidate_pages_only_not_visually_reviewed' for x in results.values()):
        raise SystemExit('No candidate evidence pages recovered; source download alone is not PASS')
if __name__ == '__main__':
    main()
