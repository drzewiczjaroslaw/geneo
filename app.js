'use strict';
const CLIENT='806869367297-tbrsuo6bn2kg6t5qrhsov5j3nt2nh9oa.apps.googleusercontent.com', FOLDER='1AlUiBEa_e9TWDlN_PF7-y_LAoDlyerXp', API='https://www.googleapis.com/drive/v3';
const $=id=>document.getElementById(id);let token='',client,account='',busy=false,pickerReady=false,selected=false;
function show(s){$('log').textContent=new Date().toLocaleTimeString('pl-PL')+' '+s+'\n'+$('log').textContent;}
function controls(){for(const id of ['check','save','read','logout'])$(id).disabled=!token||busy;$('login').disabled=!client||busy;for(const id of ['pick','pickFile'])$(id).disabled=!token||busy||!pickerReady||!account;}
const SESSION='geneo-session-012', SCOPE='https://www.googleapis.com/auth/drive';
let expires=0, timer;
function clearSession(){clearTimeout(timer);token='';expires=0;sessionStorage.removeItem(SESSION);controls();}
function schedule(){clearTimeout(timer);timer=setTimeout(()=>{clearSession();$('account').textContent='Sesja wygasła. Kliknij Połącz ponownie.';$('login').textContent='Połącz ponownie';},Math.max(0,expires-Date.now()));}
async function connected(){const u=await request('https://www.googleapis.com/oauth2/v3/userinfo');account=u.email||u.sub;localStorage.setItem('geneo-last-account',account);sessionStorage.setItem(SESSION,JSON.stringify({token,expires}));schedule();$('account').textContent=account;$('folderStatus').textContent='Folder Geneo skonfigurowany.';$('login').textContent='Zmień konto';show('Połączono z Google.');controls();}
function initGoogle(){client=google.accounts.oauth2.initTokenClient({client_id:CLIENT,scope:'openid email profile '+SCOPE,callback:async r=>{if(r.error){show(r.error);return}if(!google.accounts.oauth2.hasGrantedAllScopes(r,SCOPE)){show('Wymagana zgoda na dostęp do Dysku Google.');return;}token=r.access_token;expires=Date.now()+Number(r.expires_in||3600)*1000-15000;try{await connected();}catch(e){clearSession();show(e.message);}},error_callback:e=>show(e.type||'Błąd logowania')});controls();show('Google gotowe.');try{const saved=JSON.parse(sessionStorage.getItem(SESSION)||'null');if(saved?.token&&saved.expires>Date.now()){token=saved.token;expires=saved.expires;connected().catch(e=>{clearSession();show(e.message);});}else if(localStorage.getItem('geneo-last-account')){$('login').textContent='Połącz ponownie';$('account').textContent='Zapamiętane konto: '+localStorage.getItem('geneo-last-account');}}catch(e){clearSession();}}
async function request(url,opts={}){const r=await fetch(url,{...opts,headers:{...opts.headers,Authorization:'Bearer '+token}});if(!r.ok){let msg=await r.text();if(r.status===401){clearSession();$('account').textContent='Sesja wygasła';$('login').textContent='Połącz ponownie';}throw Error('HTTP '+r.status+' '+msg.slice(0,600));}return r.json();}
async function run(fn){busy=true;controls();try{await fn();$('sync').textContent='Ostatnia operacja: '+new Date().toLocaleString('pl-PL');}catch(e){show(e.message);if(/HTTP (403|404)/.test(e.message))show('Sprawdź uprawnienia konta do folderu Geneo oraz zgodę na pełny zakres Drive.');}finally{busy=false;controls();}}
$('login').onclick=()=>client.requestAccessToken(token?{prompt:'select_account'}:{prompt:'',hint:localStorage.getItem('geneo-last-account')||undefined});
$('logout').onclick=()=>{const t=token;clearSession();localStorage.removeItem('geneo-last-account');$('login').textContent='Zaloguj przez Google';account='';selected=false;$('folderStatus').textContent='Folder nie został jeszcze wybrany na tym koncie.';$('account').textContent='Brak połączenia';$('results').textContent='';controls();google.accounts.oauth2.revoke(t,()=>show('Rozłączono.'));};
$('check').onclick=()=>run(async()=>{const f=await request(API+'/files/'+FOLDER+'?fields=id,name,mimeType,capabilities(canAddChildren)');show('Folder: '+f.name+'; dodawanie: '+f.capabilities?.canAddChildren);});
$('save').onclick=()=>run(async()=>{const data={type:'geneo-test-v1',text:$('note').value,date:new Date().toISOString(),id:crypto.randomUUID()};const boundary='geneo'+crypto.randomUUID();const meta={name:'geneo-test-'+data.id+'.json',parents:[FOLDER],mimeType:'application/json'};const body='--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(meta)+'\r\n--'+boundary+'\r\nContent-Type: application/json\r\n\r\n'+JSON.stringify(data)+'\r\n--'+boundary+'--';const f=await request('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body});show('Zapisano '+f.name);});
$('read').onclick=()=>run(async()=>{const q="'"+FOLDER+"' in parents and trashed = false and name contains 'geneo-test-'";const p=new URLSearchParams({q,fields:'nextPageToken,files(id,name,createdTime)',orderBy:'createdTime desc',pageSize:'20'});const files=[];let page;do{if(page)p.set('pageToken',page);const list=await request(API+'/files?'+p);files.push(...(list.files||[]));page=list.nextPageToken;}while(page);const out=[];for(const f of files){try{const d=await request(API+'/files/'+f.id+'?alt=media');out.push(d.date+' | '+d.text);}catch(e){out.push(f.name+' | '+e.message);}}$('results').textContent=out.join('\n')||'Brak widocznych testów.';show('Odczytano '+out.length+' plików.');});
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(e=>show(e.message));

function initPicker(){gapi.load('picker',{callback:()=>{pickerReady=true;controls();show('Google Picker gotowy.');},onerror:()=>show('Błąd ładowania Google Picker.')});}
$('pickerKey').value=localStorage.getItem('geneo-picker-key')||'';
function openPicker(folder){
 const key=$('pickerKey').value.trim();if(!key){show('Wprowadź klucz API Google Picker.');return;}
 localStorage.setItem('geneo-picker-key',key);
 try{
 const view=new google.picker.DocsView(folder?google.picker.ViewId.FOLDERS:google.picker.ViewId.DOCS).setIncludeFolders(true).setSelectFolderEnabled(folder);
 if(folder)view.setMimeTypes('application/vnd.google-apps.folder');else view.setParent(FOLDER);
 const picker=new google.picker.PickerBuilder().addView(view).setOAuthToken(token).setDeveloperKey(key).setAppId('806869367297').setOrigin(location.origin).setTitle(folder?'Wybierz folder Geneo':'Wybierz plik geneo-test z folderu Geneo').setCallback(data=>{
 if(data.action!==google.picker.Action.PICKED)return;
 const doc=data.docs?.[0];if(!doc)return;
 if(folder){if(doc.id!==FOLDER){show('To nie jest skonfigurowany folder Geneo. Wybierz właściwy folder.');return;}selected=true;localStorage.setItem('geneo-folder:'+account,FOLDER);$('folderStatus').textContent='Wybrano folder Geneo.';$('check').click();}
 else {run(async()=>{const f=await request(API+'/files/'+encodeURIComponent(doc.id)+'?fields=id,name,parents');if(!f.parents?.includes(FOLDER)||!f.name.startsWith('geneo-test-')){show('Wybrany plik nie jest testem Geneo.');return;}show('Udostępniono aplikacji plik '+f.name);const d=await request(API+'/files/'+f.id+'?alt=media');$('results').textContent=d.date+' | '+d.text;});}
 }).build();picker.setVisible(true);
 }catch(e){show('Picker: '+e.message);}
}
$('pick').onclick=()=>openPicker(true);$('pickFile').onclick=()=>openPicker(false);
