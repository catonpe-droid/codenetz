const RECIPIENT = 'dhepesm@gmail.com';
const RITUALS = ['रुद्राभिषेक','पूर्ण सिंहासन अभिषेक','पाद्यपूजा','तळी भरणे','जागरण-गोंधळ','जावळ काढणे','पुरणपोळी नैवेद्य','दहीभात नैवेद्य','अन्य धार्मिक विधी'];
function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index').setTitle('ऑनलाइन पूजा नोंदणी').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
function submitPuja(form) {
  if (!form || form.website) throw new Error('अवैध विनंती.');
  const clean = (v, max) => String(v == null ? '' : v).trim().slice(0, max || 250);
  const f = {};
  ['name','address','city','district','mobile','email','ritual','other','date','time','count','forName','gotra','sankalp','fee','payment','transaction','consent1','consent2','consent3'].forEach(k => f[k] = clean(form[k], ['address','sankalp'].includes(k) ? 1500 : 250));
  if (!f.name || !f.address || !f.city || !f.district || !/^[6-9][0-9]{9}$/.test(f.mobile) || !RITUALS.includes(f.ritual) || (f.ritual === RITUALS[8] && !f.other) || !f.forName || !/^\d{4}-\d{2}-\d{2}$/.test(f.date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(f.time) || !/^\d{1,5}$/.test(f.count) || Number(f.count) < 1 || !['consent1','consent2','consent3'].every(k => f[k] === 'yes')) throw new Error('कृपया सर्व आवश्यक माहिती योग्य प्रकारे भरा.');
  if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) throw new Error('ई-मेल आयडी तपासा.');
  if (f.date < Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd')) throw new Error('पूजेसाठी आजची किंवा पुढील तारीख निवडा.');
  const attachments = [];
  if (form.receipt && typeof form.receipt.getBytes === 'function' && form.receipt.getBytes().length) {
    const blob = form.receipt;
    if (blob.getBytes().length > 4 * 1024 * 1024 || !['application/pdf','image/jpeg','image/png'].includes(blob.getContentType())) throw new Error('पावती PDF, JPG किंवा PNG आणि ४ MB पर्यंत असावी.');
    attachments.push(blob);
  }
  const id = 'KD-' + Utilities.getUuid().slice(0,8).toUpperCase();
  const stamp = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'dd/MM/yyyy HH:mm');
  const sections = [
    ['भक्ताची वैयक्तिक माहिती', [['पूर्ण नाव',f.name],['पत्ता',f.address],['गाव / शहर',f.city],['जिल्हा',f.district],['मोबाईल',f.mobile],['ई-मेल',f.email]]],
    ['पूजा व धार्मिक विधी', [['निवडलेला विधी',f.ritual],['अन्य विधी',f.other],['इच्छित तारीख',f.date],['इच्छित वेळ',f.time],['भक्तांची संख्या',f.count],['पूजा कोणाच्या नावाने',f.forName],['गोत्र',f.gotra],['विशेष संकल्प / नवस',f.sankalp]]],
    ['शुल्क व व्यवहार', [['नमूद केलेले शुल्क',f.fee],['पेमेंट पद्धत',f.payment],['व्यवहार क्रमांक',f.transaction],['पावती',attachments.length ? 'ई-मेलसोबत जोडली आहे' : 'जोडलेली नाही']]],
    ['भक्ताची संमती', [['माहिती योग्य असल्याची खात्री','मान्य'],['देवस्थानाचे नियम व अटी','मान्य'],['तारीख निश्चित झाल्यानंतर नोंदणी पूर्ण','मान्य'],['भक्ताचे नाव',f.name],['नोंदणी दिनांक व वेळ',stamp]]]
  ];
  const esc = s => String(s || '—').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const rows = sections.map(([title,items]) => '<h3 style="background:#fbefd3;color:#76260e;padding:10px;margin:20px 0 0">'+esc(title)+'</h3><table style="width:100%;border-collapse:collapse">'+items.map(([k,v])=>'<tr><td style="border:1px solid #eadbbd;padding:8px;width:40%;font-weight:bold">'+esc(k)+'</td><td style="border:1px solid #eadbbd;padding:8px;white-space:pre-wrap">'+esc(v)+'</td></tr>').join('')+'</table>').join('');
  const plain = 'नवीन पूजा नोंदणी विनंती\nसंदर्भ क्रमांक: '+id+'\n'+sections.map(([t,items])=>t+'\n'+items.map(([k,v])=>k+': '+(v||'—')).join('\n')).join('\n\n')+'\nदेवस्थानाने तारीख, वेळ व शुल्क तपासून भक्ताशी संपर्क साधावा.';
  const html = '<div style="max-width:680px;margin:auto;font-family:Arial,sans-serif;color:#36200f"><div style="background:#76260e;color:#fff;text-align:center;padding:22px"><h2 style="margin:0">श्री खंडोबा देवस्थान</h2>अणदूर – नळदुर्ग<br>नवीन ऑनलाइन पूजा नोंदणी विनंती</div><p><b>संदर्भ क्रमांक:</b> '+esc(id)+'<br><b>प्राप्त वेळ:</b> '+esc(stamp)+'</p>'+rows+'<p>कृपया तारीख, वेळ व शुल्क तपासून भक्ताशी संपर्क साधावा. ही अंतिम बुकिंग किंवा पेमेंटची पुष्टी नाही.</p><p style="text-align:center;color:#76260e">॥ श्री खंडोबा प्रसन्न ॥</p></div>';
  const options = {to:RECIPIENT,subject:'नवीन पूजा नोंदणी | '+f.ritual+' | '+id,body:plain,htmlBody:html,name:'श्री खंडोबा देवस्थान – ई-सेवा',attachments:attachments};
  if (f.email) options.replyTo = f.email;
  MailApp.sendEmail(options);
  return {ok:true, id:id};
}