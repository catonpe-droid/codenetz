# श्री खंडोबा देवस्थान – ई-सेवा
1. Open https://script.google.com/ and create a new project.
2. Paste apps-script/Code.gs into Code.gs.
3. Add an HTML file named Index and paste all of puja-form.html into it.
4. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone. Authorize the MailApp permission.
5. Copy the deployed /exec URL into PUJA_WEB_APP_URL in puja-config.js. Commit the change.
6. Open e-seva.html from the website; submit a test request using non-sensitive test information. Confirm the mail arrived at dhepesm@gmail.com, the reference number appeared, and optional receipt attachment is present.
Until step 5 the website shows a disabled preview and accepts no submissions. No payment gateway is included; fee and payment fields are for recording details only. The contact shown is the existing website's 10-digit number, 7387994411; confirm with the temple.
