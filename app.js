'use strict';
const CLIENT='806869367297-tbrsuo6bn2kg6t5qrhsov5j3nt2nh9oa.apps.googleusercontent.com', FOLDER='1AlUiBEa_e9TWDlN_PF7-y_LAoDlyerXp', API='https://www.googleapis.com/drive/v3';
const $=id=>document.getElementById(id);let token='',client,account='',busy=false,pickerReady=false,selected=false;
function show(s){$('log').textContent=new Date().toLocaleTimeString('pl-PL')+' '+s+'\n'+$('log').textContent;}
function controls(){for(const id of ['check','save','read','logout'])$(id).disabled=!token||busy;$('login').disabled=!client||busy;for(const id of ['pick','pickFile'])$(id).disabled=!token||busy||!pickerReady||!account;}
function initGoogle(){client=google.accounts.oauth2.initTokenClient({client_id:CLIENT,scope:'openid email profile https://www.googleapis.com/auth/drive.file',callback:async r=>{if(r.error){show(r.error);return}token=r.access_token;controls();try{const u=await request('https://www.googleapis.com/oauth2/v3/userinfo');account=u.email||u.sub;selected=localStorage.getItem('geneo-folder:'+account)===FOLDER; $('folderStatus').textContent=selected?'Zapamiętano folder Geneo dla tego konta.':'Wybierz folder Geneo dla tego konta.';controls();$('account').textContent=account;show('Połączono z Google.');}catch(e){show(e.message);}},error_callback:e=>show(e.type||'Błąd logowania')});controls();show('Google gotowe.');}
async function request(url,opts={}){const r=await fetch(url,{...opts,headers:{...opts.headers,Authorization:'Bearer '+token}});if(!r.ok){let msg=await r.text();if(r.status===401){token='';controls();$('account').textContent='Sesja wygasła';}throw Error('HTTP '+r.status+' '+msg.slice(0,600));}return r.json();}
async function run(fn){busy=true;controls();try{await fn();$('sync').textContent='Ostatnia operacja: '+new Date().toLocaleString('pl-PL');}catch(e){show(e.message);if(/HTTP (403|404)/.test(e.message))show('Wybierz folder Geneo przez Google Picker. Jeśli nie widzisz testów drugiego konta, użyj przycisku udostępniania pliku testowego aplikacji.');}finally{busy=false;controls();}}
$('login').onclick=()=>client.requestAccessToken({prompt:'select_account'});
$('logout').onclick=()=>{const t=token;token='';account='';selected=false;$('folderStatus').textContent='Folder nie został jeszcze wybrany na tym koncie.';$('account').textContent='Brak połączenia';$('results').textContent='';controls();google.accounts.oauth2.revoke(t,()=>show('Rozłączono.'));};
$('check').onclick=()=>run(async()=>{const f=await request(API+'/files/'+FOLDER+'?fields=id,name,mimeType,capabilities(canAddChildren)');show('Folder: '+f.name+'; dodawanie: '+f.capabilities?.canAddChildren);});
$('save').onclick=()=>run(async()=>{const data={type:'geneo-test-v1',text:$('note').value,date:new Date().toISOString(),id:crypto.randomUUID()};const boundary='geneo'+crypto.randomUUID();const meta={name:'geneo-test-'+data.id+'.json',parents:[FOLDER],mimeType:'application/json'};const body='--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(meta)+'\r\n--'+boundary+'\r\nContent-Type: application/json\r\n\r\n'+JSON.stringify(data)+'\r\n--'+boundary+'--';const f=await request('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body});show('Zapisano '+f.name);});
$('read').onclick=()=>run(async()=>{const q="'"+FOLDER+"' in parents and trashed = false and name contains 'geneo-test-'";const p=new URLSearchParams({q,fields:'nextPageToken,files(id,name,createdTime)',orderBy:'createdTime desc',pageSize:'20'});const list=await request(API+'/files?'+p);const out=[];for(const f of list.files){try{const d=await request(API+'/files/'+f.id+'?alt=media');out.push(d.date+' | '+d.text);}catch(e){out.push(f.name+' | '+e.message);}}$('results').textContent=out.join('\n')||'Brak widocznych testów.';show('Odczytano '+out.length+' plików.');});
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
