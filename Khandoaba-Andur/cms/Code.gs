const CMS_FILE='TEMPLE_CMS_FILE', CMS_OWNER='TEMPLE_CMS_OWNER', CMS_BACKUP='TEMPLE_CMS_BACKUP';
function setupCms(){
 const active=Session.getActiveUser().getEmail().toLowerCase(), effective=Session.getEffectiveUser().getEmail().toLowerCase();
 if(!active||active!==effective)throw Error('Run setup from your own Google account.');
 const p=PropertiesService.getScriptProperties();if(p.getProperty(CMS_OWNER)&&p.getProperty(CMS_OWNER)!==active)throw Error('Not authorized.');
 const lock=LockService.getScriptLock();lock.waitLock(20000);try{p.setProperty(CMS_OWNER,active);if(!p.getProperty(CMS_FILE)){const f=DriveApp.createFile('Khandoba Website CMS.json',JSON.stringify(seed_()),MimeType.PLAIN_TEXT);p.setProperty(CMS_FILE,f.getId());}return 'CMS initialized successfully';}finally{lock.releaseLock();}
}
function owner_(){const a=Session.getActiveUser().getEmail().toLowerCase(),o=PropertiesService.getScriptProperties().getProperty(CMS_OWNER);return !!a&&!!o&&a===o;}
function requireOwner_(){if(!owner_())throw Error('Access denied. Sign in with the Google account used during setup.');}
function read_(){const id=PropertiesService.getScriptProperties().getProperty(CMS_FILE);return id?JSON.parse(DriveApp.getFileById(id).getBlob().getDataAsString('UTF-8')):seed_();}
function doGet(e){const mode=e&&e.parameter&&e.parameter.mode||'admin';if(mode==='data'){const data=read_();data.posts=data.posts.filter(p=>p.kind!=='draft');const ids=new Set(data.posts.map(p=>p.id));data.history=data.history.filter(h=>ids.has(h.id));const json=JSON.stringify(data).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');return ContentService.createTextOutput('TempleCMSReceive('+json+');').setMimeType(ContentService.MimeType.JAVASCRIPT);}
 if(mode!=='admin'||!owner_())return HtmlService.createHtmlOutput('<meta name="viewport" content="width=device-width"><h2>Access denied</h2><p>Please sign in with the authorized Google account.</p>');
 return HtmlService.createHtmlOutputFromFile('Admin').setTitle('Khandoba Website Admin');
}
function loadCms(){requireOwner_();return read_();}
function saveCms(d,expected){requireOwner_();if(!d||typeof d!=='object')throw Error('Invalid data.');
 const s=seed_();const arrays=['slides','gallery','videos','posts','history','fields'];for(const k of arrays){if(!Array.isArray(d[k])||d[k].length>300)throw Error('Invalid '+k);}
 if(!d.settings||!d.photos||d.slides.length<1)throw Error('At least one banner is required.');
 const img=x=>typeof x==='string'&&(x===''||/^https:\/\//i.test(x)||/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(x)&&x.length<=400000);
 const str=(v,n)=>typeof v==='string'&&v.length<=n;
 for(const k of Object.keys(s.settings))if(!str(d.settings[k],300))throw Error('Invalid '+k);
 if(!/^\d{10}$/.test(d.settings.phone)||!/^\d{10}$/.test(d.settings.phone2)||!/^\S+@\S+\.\S+$/.test(d.settings.email))throw Error('Check contact details.');
 for(const k of Object.keys(s.photos))if(!img(d.photos[k]))throw Error('Invalid photo.');
 for(const x of d.slides)if(!str(x.title,300)||!str(x.over,300)||!str(x.subtitle,300)||!str(x.text,2000)||!x.title||!x.image||!img(x.image))throw Error('Invalid banner.');
 for(const x of d.gallery)if(!str(x.title,300)||!x.image||!img(x.image))throw Error('Invalid gallery photo.');
 for(const x of d.videos)if(!str(x.title,300)||!/^[-_A-Za-z0-9]{11}$/.test(x.id))throw Error('Invalid YouTube video ID.');
 const ids=new Set();for(const x of d.posts){if(!/^[A-Za-z0-9_-]+$/.test(x.id)||ids.has(x.id)||!str(x.title,500)||!x.title||!str(x.body,160000)||!str(x.summary,3000)||!img(x.cover)||!['news','archive','page','draft'].includes(x.kind)||!/^\d{4}-\d{2}(?:-\d{2})?$/.test(x.date)||!str(x.path,500)||!x.path.endsWith('/'+x.id+'.html'))throw Error('Invalid or duplicate article: '+x.title);ids.add(x.id)}
 for(const x of d.history)if(!ids.has(x.id)||!str(x.title,500)||!str(x.summary,3000)||!img(x.cover))throw Error('Invalid history card.');
 if(d.fields.length!==s.fields.length)throw Error('Invalid page fields.');d.fields=s.fields.map((f,i)=>{if(!str(d.fields[i].value,5000))throw Error('Invalid page text.');return Object.assign({},f,{value:d.fields[i].value});});
 const lock=LockService.getScriptLock();lock.waitLock(20000);try{const old=read_();if(old.version!==expected)throw Error('Another update was published. Reload before publishing.');d.version=old.version+1;d.updated=new Date().toISOString();const raw=JSON.stringify(d);if(Utilities.newBlob(raw).getBytes().length>4*1024*1024)throw Error('Content limit 4 MB. Reduce image size or use image URLs.');
 const p=PropertiesService.getScriptProperties(),id=p.getProperty(CMS_FILE);if(!id)throw Error('Run setupCms first.');const previous=JSON.stringify(old),backup=p.getProperty(CMS_BACKUP);if(backup)DriveApp.getFileById(backup).setContent(previous);else p.setProperty(CMS_BACKUP,DriveApp.createFile('Khandoba Website CMS previous version.json',previous,MimeType.PLAIN_TEXT).getId());DriveApp.getFileById(id).setContent(raw);return {version:d.version,updated:d.updated};}finally{lock.releaseLock();}
}
function restoreCms(expected){requireOwner_();const id=PropertiesService.getScriptProperties().getProperty(CMS_BACKUP);if(!id)throw Error('No backup available.');return saveCms(JSON.parse(DriveApp.getFileById(id).getBlob().getDataAsString('UTF-8')),expected);}
