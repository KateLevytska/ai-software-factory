# Post-hoc patch for the performance sensitivity check (not part of any run): replaces the Google Fonts
# <link>s of a product's index.html with self-hosted woff2 files (Fontsource, weights 400–700,
# subsets latin, latin-ext, cyrillic, cyrillic-ext — ґ and ₴ included) declared in styles.css.
# usage: python3 self-host-fonts.py <product root> <fontsource dir> <family-id>...
import os,re,shutil,sys
root,fs,fams=sys.argv[1],sys.argv[2],sys.argv[3:]
SUB=('latin','latin-ext','cyrillic','cyrillic-ext'); out=os.path.join(root,'frontend/public/fonts'); os.makedirs(out,exist_ok=True)
faces=[]
for fam in fams:
  for w in (400,500,600,700):
    css=open(os.path.join(fs,fam,f'{w}.css')).read()
    for block in re.findall(r'@font-face\s*\{.*?\}',css,re.S):
      m=re.search(r'files/([\w-]+-(%s)-%d-normal)\.woff2'%('|'.join(re.escape(s) for s in SUB),w),block)
      if not m: continue
      shutil.copy(os.path.join(fs,fam,'files',m.group(1)+'.woff2'),out)
      block=re.sub(r'src:[^;]+;',f"src: url('/fonts/{m.group(1)}.woff2') format('woff2');",block)
      faces.append(block)
styles=os.path.join(root,'frontend/src/styles.css'); s=open(styles).read()
mark='/* self-hosted fonts (post-hoc performance patch) */'
if mark not in s:
  i=s.find('\n',s.rfind('@import'))+1 if '@import' in s else 0   # @font-face after the @imports
  s=s[:i]+'\n'+mark+'\n'+'\n'.join(faces)+'\n'+s[i:]
  open(styles,'w').write(s)
idx=os.path.join(root,'frontend/src/index.html'); h=open(idx).read()
h2=re.sub(r'\s*<link[^>]+fonts\.(googleapis|gstatic)\.com[^>]*>','',h,flags=re.S)
open(idx,'w').write(h2)
print(f'{len(faces)} @font-face, {len(os.listdir(out))} woff2 files; google links removed: {h!=h2}')
