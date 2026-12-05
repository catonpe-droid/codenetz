/**
 * Muktarang AdDesk private Apps Script backend.
 * Deploy as web app, execute as owner, access only your Workspace domain
 * (or only yourself for a personal Google account). Never deploy anonymously.
 * Script properties: SPREADSHEET_ID, ALLOWED_EMAILS (comma separated).
 * Add index.html from this repository as an Apps Script HTML file named Index.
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
function doGet(){authorize_();return HtmlService.createHtmlOutputFromFile('Index').setTitle('Muktarang AdDesk').addMetaTag('viewport','width=device-width, initial-scale=1');}
function read_(sh){
  var n=sh.getLastRow();
  if(n<2)return {revision:0,data:null};
  var rows=sh.getRange(2,1,n-1,4).getValues(), rev=Number(rows[rows.length-1][0]), data=rows.filter(function(r){return Number(r[0])===rev;}).map(function(r){return String(r[3]).slice(1);}).join('');
  return {revision:rev,data:data};
}
function loadWorkspace(){
  authorize_();var lock=LockService.getScriptLock();lock.waitLock(10000);
  try{return read_(sheet_());}finally{lock.releaseLock();}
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
function saveWorkspace(raw,expectedRevision){
  var email=authorize_();
  if(typeof raw!=='string'||raw.length>2000000)throw new Error('Workspace exceeds 2 MB; migration required.');
  var d=JSON.parse(raw);validate_(d);
  var lock=LockService.getScriptLock();lock.waitLock(15000);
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
