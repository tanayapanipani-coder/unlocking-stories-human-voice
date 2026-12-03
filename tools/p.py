import re,sys
from misaki import en
import os,espeakng_loader
from phonemizer.backend.espeak.wrapper import EspeakWrapper
EspeakWrapper.set_library(espeakng_loader.get_library_path()); os.environ['ESPEAK_DATA_PATH']='./espeakng_loader'; EspeakWrapper.set_data_path('./espeakng_loader/espeak-ng-data')
from phonemizer import phonemize
OOV=set()
def fb(t):
  OOV.add(t.text); r=phonemize(t.text,language='en-us',backend='espeak',with_stress=True,strip=True)
  for a,b in (('tʃ','ʧ'),('dʒ','ʤ'),('oʊ','O'),('eɪ','A'),('aɪ','I'),('aʊ','W'),('ɔɪ','Y'),('ɚ','əɹ'),('ɝ','ɜɹ'),('ɐ','ə'),('ː','')): r=r.replace(a,b)
  return r,1
g=en.G2P(trf=False,british=False,fallback=fb)
IPA={'Tovaangar':'tovˈɑːŋɑɾ','Gabrielino':'ɡˌɑbɹiəlˈinO','Tongva':'tˈɑŋvə','Kizh':'kˈiʧ','ti’at':'tˈiˌɑt','Ti’at':'tˈiˌɑt','Chumash':'ʧˈumæʃ','Cahuilla':'kəwˈiə','Serrano':'səɹˈɑnO','Luiseño':'lˌuəsˈAnjO','Mojave':'mOhˈɑvi','Alvitre':'ælvˈitɹA','abalone':'ˌɑbɑlˈOni','Abalone':'ˌɑbɑlˈOni','asphaltum':'æsfˈɔltəm','tule':'tˈuli','tules':'tˈuliz','Cindi':'sˈɪndi','CE':'sˌiˈi','Renick':'ɹˈɛnɪk','soapstone':'sˈOpstˌOn','jewellery':'ʤˈuəlɹi','Eelgrass':'ˈilɡɹˌæs','dogbane':'dˈɔɡbˌAn','San':'sæn','lineage':'lˈɪniɪʤ','Tovaangar':'tovˈɑːŋɑɾ'}
def ph(t):
  t=t.replace('’s',"'s")if 0 else t
  t=re.sub(r"\b("+'|'.join(sorted(map(re.escape,IPA),key=len,reverse=True))+r")\b",lambda m:f"[{m[1]}](/{IPA[m[1]]}/)",t.replace(' -a ',' — a ').replace(' - ',' — ')); t=t.replace('’',"'") if 'ti’at' not in t.lower() else re.sub(r"(?<!ti)’",  "'",t)
  return g(t)[0]
if __name__=='__main__':
  for m in re.findall(r"story:\[(.*?)\] \}",open(sys.argv[1]).read(),re.S):
    for p in re.findall(r"'([^']*)'",m):
      for s in re.findall(r'.+?[.!?][”"]?(?=\s|$)',p): print(ph(s.strip()))
  print('OOV',OOV)
