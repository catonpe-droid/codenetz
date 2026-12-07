/**
 * AdDesk API v6. Frontend runs on CodeNetz; this script stores data only.
 * Keep SPREADSHEET_ID unchanged. Keep API_ACCESS_KEY in Script Properties; existing keys still work.
 * New passwords must be 8–128 characters with uppercase, lowercase, number and symbol.
 * Prefer a unique randomly generated password of at least 12 characters. Never commit it.
 * Deploy web app as owner with access Anyone; API authenticates every POST.
 * No data is exposed by GET. Keep the spreadsheet private.
 */
function authorize_() {
  var email=String(Session.getActiveUser().getEmail()||'').toLowerCase().trim();
  var allowed=String(PropertiesService.getScriptProperties().getProperty('ALLOWED_EMAILS')||'').toLowerCase().split(',').map(function(x){return x.trim();});
  if (!email || allowed.indexOf(email)<0) throw new Error('Access denied. Sign in with an authorized Google account.');
  return email;
}
function sheet_(){
  var id=PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if(!id)throw new Error('Set SPREADSHEET_ID in script properties.');
  var ss=SpreadsheetApp.openById(id), sh=ss.getSheetByName('Workspace');
  if(!sh){sh=ss.insertSheet('Workspace');sh.appendRow(['Revision','Saved at','Saved by','JSON chunk']);}
  return sh;
}
function doGet(){return json_({ok:true,service:'Muktarang AdDesk API',version:6});}
function json_(value){return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);}
function validKey_(candidate){
  var secret=PropertiesService.getScriptProperties().getProperty('API_ACCESS_KEY')||'';
  if(secret.length<8||typeof candidate!=='string'||candidate.length>512)return false;
  var a=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,secret,Utilities.Charset.UTF_8);
  var b=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,candidate,Utilities.Charset.UTF_8);
  var diff=0;for(var i=0;i<a.length;i++)diff|=a[i]^b[i];return diff===0;
}
function passwordPolicy_(p){
  return typeof p==='string'&&p.length>=8&&p.length<=128&&/[A-Z]/.test(p)&&/[a-z]/.test(p)&&/[0-9]/.test(p)&&/[^A-Za-z0-9\s]/.test(p)&&!/\s/.test(p);
}
function tokenHash_(s){
 return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(function(x){return ('0'+(x&255).toString(16)).slice(-2);}).join('');
}
function sessions_(props,now){
 var sessions;try{sessions=JSON.parse(props.getProperty('AD_TRUSTED_SESSIONS')||'[]');}catch(e){sessions=[];}
 return Array.isArray(sessions)?sessions.filter(function(s){return s&&typeof s.hash==='string'&&s.until>now;}):[];
}
function issueToken_(props,sessions,now){
 var token='adt1_'+(Utilities.getUuid()+Utilities.getUuid()).replace(/-/g,'');
 sessions.push({hash:tokenHash_(token),until:now+7*86400000});
 props.setProperty('AD_TRUSTED_SESSIONS',JSON.stringify(sessions.slice(-10)));
 return token;
}
function authenticate_(q){
 // A trusted-session load only verifies an existing token. It must not wait
 // behind a slow spreadsheet write or take the global mutation lock.
 if(q.action==='load'&&typeof q.key==='string'&&/^adt1_[0-9a-f]{64}$/i.test(q.key)){
  var p=PropertiesService.getScriptProperties(),h=tokenHash_(q.key);
  if(!sessions_(p,Date.now()).some(function(s){return s.hash===h;}))throw new Error('Trusted session expired. Reconnect with password.');
  return {};
 }
 var lock=LockService.getScriptLock();lock.waitLock(25000);
 try{
  var props=PropertiesService.getScriptProperties(),now=Date.now(),sessions=sessions_(props,now);
  var isToken=typeof q.key==='string'&&/^adt1_[0-9a-f]{64}$/i.test(q.key);
  var hash=isToken?tokenHash_(q.key):'',trusted=isToken&&sessions.some(function(s){return s.hash===hash;});
  if(isToken&&!trusted)throw new Error('Trusted session expired. Reconnect with password.');
  if(!isToken){
   var state;try{state=JSON.parse(props.getProperty('AD_AUTH_LIMIT')||'{}');}catch(e){state={};}
   if(Number(state.until||0)>now)throw new Error('Too many attempts. Try again in five minutes.');
   if(!state.start||now-state.start>600000||state.until)state={start:now,count:0,until:0};
   if(!validKey_(q.key)){
    state.count=(state.count||0)+1;if(state.count>=5)state.until=now+300000;
    props.setProperty('AD_AUTH_LIMIT',JSON.stringify(state));
    throw new Error(state.until?'Too many attempts. Try again in five minutes.':'Incorrect password');
   }
   props.deleteProperty('AD_AUTH_LIMIT');
  }
  if(q.action==='trustedLogin'||q.action==='loginAndLoad'){
   if(isToken)throw new Error('Password required');
   return {token:issueToken_(props,sessions,now),expiresInDays:7};
  }
  if(q.action==='logout'){
   if(isToken)props.setProperty('AD_TRUSTED_SESSIONS',JSON.stringify(sessions.filter(function(s){return s.hash!==hash;})));
   return {loggedOut:true};
  }
  if(q.action==='changePassword'){
   if(isToken&&!validKey_(q.oldPassword))throw new Error('Incorrect current password');
   if(!passwordPolicy_(q.newPassword))throw new Error('Use 8–128 characters with uppercase, lowercase, number and symbol; no spaces.');
   if(validKey_(q.newPassword))throw new Error('Choose a different password.');
   props.setProperty('API_ACCESS_KEY',q.newPassword);
   props.deleteProperty('AD_TRUSTED_SESSIONS');
   return {changed:true,token:issueToken_(props,[],now)};
  }
  return {};
 }finally{lock.releaseLock();}
}
function doPost(e){
 try{
  if(!e||!e.postData||!e.postData.contents||e.postData.contents.length>2100000)return json_({ok:false,error:'Invalid request'});
  var q=JSON.parse(e.postData.contents);
  if(!q||typeof q!=='object'||Array.isArray(q))return json_({ok:false,error:'Invalid request'});
  var auth=authenticate_(q);
  if(q.action==='loginAndLoad'){
   var snapshot=loadWorkspace_();
   return json_({ok:true,result:{token:auth.token,expiresInDays:auth.expiresInDays,data:snapshot.data,revision:snapshot.revision}});
  }
  if(['trustedLogin','logout','changePassword'].indexOf(q.action)>=0)return json_({ok:true,result:auth});
  if(q.action==='load')return json_({ok:true,result:loadWorkspace_()});
  if(q.action==='save')return json_({ok:true,result:saveWorkspace_(q.data,q.revision,'API administrator')});
  return json_({ok:false,error:'Unknown action'});
 }catch(err){return json_({ok:false,error:String(err.message||'Request failed').slice(0,250)});}
}
function read_(sh){
  var n=sh.getLastRow();
  if(n<2)return {revision:0,data:null};
  // Revisions are appended as contiguous chunks. Read only the newest revision,
  // not the entire historical workspace, to shorten the shared lock hold.
  var rev=null, chunks=[], end=n, done=false;
  while(end>=2&&!done){
    var start=Math.max(2,end-63);
    var rows=sh.getRange(start,1,end-start+1,4).getValues();
    for(var i=rows.length-1;i>=0;i--){
      var rowRev=Number(rows[i][0]);
      if(rev===null)rev=rowRev;
      if(rowRev!==rev){done=true;break;}
      chunks.push(String(rows[i][3]).slice(1));
    }
    end=start-1;
  }
  return {revision:rev,data:chunks.reverse().join('')};
}
function loadWorkspace(){authorize_();return loadWorkspace_();}
function completeSnapshot_(snapshot){
 if(snapshot.revision===0&&snapshot.data===null)return true;
 if(!Number.isSafeInteger(snapshot.revision)||snapshot.revision<1||typeof snapshot.data!=='string')return false;
 try{
  var d=JSON.parse(snapshot.data);
  return !!d&&Array.isArray(d.bookings)&&Array.isArray(d.rates)&&Array.isArray(d.audit)&&!!d.settings&&Number.isSafeInteger(d.seq)&&Number.isSafeInteger(d.pseq);
 }catch(e){return false;}
}
function loadWorkspace_(){
 // Save appends complete revisions and never modifies historical rows.
 // Read an immutable row range without holding the global write lock.
 // If a concurrent append is not yet visible in full, fall back to the
 // existing locked read. Never return incomplete or empty fabricated data.
 var id=PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
 if(!id)throw new Error('Set SPREADSHEET_ID in script properties.');
 var sh=SpreadsheetApp.openById(id).getSheetByName('Workspace');
 if(sh){
  var snapshot=read_(sh);
  if(completeSnapshot_(snapshot))return snapshot;
 }
 var lock=LockService.getScriptLock();lock.waitLock(25000);
 try{
  var stable=read_(sheet_());
  if(!completeSnapshot_(stable))throw new Error('Workspace snapshot is incomplete. Contact administrator.');
  return stable;
 }finally{lock.releaseLock();}
}
function validate_(d){
  if(!d||!Array.isArray(d.bookings)||!Array.isArray(d.rates)||!Array.isArray(d.audit)||!d.settings||!Number.isSafeInteger(d.seq)||!Number.isSafeInteger(d.pseq))throw new Error('Invalid workspace.');
  var ids={},nums={},pids={};
  d.bookings.forEach(function(b){
    if(!b.id||ids[b.id]||!b.no||nums[b.no]||!b.name||!Array.isArray(b.items)||!b.items.length||!Array.isArray(b.payments))throw new Error('Invalid or duplicate booking.');
    ids[b.id]=true;nums[b.no]=true;
    var subtotal=b.items.reduce(function(s,i){if(!Number.isSafeInteger(i.qty)||i.qty<1||!Number.isFinite(i.rate)||i.rate<0)throw new Error('Invalid line item.');return s+Math.round(i.qty*i.rate*100);},0);
    var discount=Math.round(Number(b.discount)*100),tax=Number(b.tax);
    if(!Number.isFinite(discount)||discount<0||!Number.isFinite(tax)||tax<0||tax>100)throw new Error('Invalid tax or discount.');
    var net=subtotal-Math.min(subtotal,discount),due=net+Math.round(net*tax/100),paid=0;
    b.payments.forEach(function(p){if(!p.id||!p.no||pids[p.no]||!Number.isFinite(p.amount)||p.amount<=0)throw new Error('Invalid or duplicate payment.');pids[p.no]=true;paid+=Math.round(p.amount*100);});
    if(paid>due)throw new Error('Payment exceeds invoice amount.');
  });
}
function saveWorkspace(raw,expectedRevision){return saveWorkspace_(raw,expectedRevision,authorize_());}
function saveWorkspace_(raw,expectedRevision,email){
  if(typeof raw!=='string'||raw.length>2000000)throw new Error('Workspace exceeds 2 MB; migration required.');
  var d=JSON.parse(raw);validate_(d);
  var lock=LockService.getScriptLock();lock.waitLock(25000);
  try{
    var sh=sheet_(),old=read_(sh);
    if(old.revision!==Number(expectedRevision))throw new Error('Another user saved a newer version. Reload and re-enter your change.');
    if(old.data){var prev=JSON.parse(old.data);
      if(d.seq<prev.seq||d.pseq<prev.pseq)throw new Error('Sequence cannot decrease.');
      prev.bookings.forEach(function(b){var next=d.bookings.find(function(x){return x.id===b.id;});if(!next||next.no!==b.no||next.bookingNo!==b.bookingNo)throw new Error('Existing invoice identifiers cannot be removed or changed.');b.payments.forEach(function(p){var same=next.payments.find(function(x){return x.id===p.id;});if(!same||JSON.stringify(same)!==JSON.stringify(p))throw new Error('Existing payments cannot be changed or removed.');});});
    }
    var rev=old.revision+1, rows=[];
    for(var i=0;i<raw.length;i+=30000)rows.push([rev,new Date(),email,'~'+raw.slice(i,i+30000)]);
    sh.getRange(sh.getLastRow()+1,1,rows.length,4).setValues(rows);
    SpreadsheetApp.flush();return {revision:rev};
  }finally{lock.releaseLock();}
}
