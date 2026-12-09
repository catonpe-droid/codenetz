<?php
declare(strict_types=1);
/*
 * Caffeine Craft API foundation. Requires PHP 8.2+, PDO SQLite, HTTPS,
 * company-controlled environment variables and a private DB location.
 * Not wired to the GitHub Pages demo. No real payments or tax invoices.
 */
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex, nofollow');
function reply(int $code,array $data): never { http_response_code($code);echo json_encode($data,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);exit; }
function fail(int $code,string $message): never {reply($code,['error'=>$message]);}
if (($_SERVER['HTTPS']??'')!=='on' && PHP_SAPI!=='cli-server') fail(403,'HTTPS required');
$path=getenv('CC_DB_PATH');$hash=getenv('CC_ADMIN_PASSWORD_HASH');
if(!$path||!$hash||!str_starts_with($path,'/'))fail(503,'Company server configuration required');
$root=realpath($_SERVER['DOCUMENT_ROOT']??'');$dir=realpath(dirname($path));
if(!$dir||!is_writable($dir)||($root&&($dir===$root||str_starts_with($dir,$root.'/'))))fail(503,'Database must be outside the public web root');
umask(0077);
ini_set('session.use_strict_mode','1');
session_name('cc_owner');session_set_cookie_params(['secure'=>true,'httponly'=>true,'samesite'=>'Strict','path'=>'/']);session_start();
try{
$db=new PDO('sqlite:'.$path,null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
$db->exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
$db->exec("CREATE TABLE IF NOT EXISTS products(sku TEXT PRIMARY KEY,name TEXT NOT NULL,category TEXT NOT NULL,price_paise INTEGER NOT NULL CHECK(price_paise>=0),stock INTEGER NOT NULL CHECK(stock>=0),pack_size TEXT NOT NULL,description TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1,hsn TEXT, gst_basis_points INTEGER);
CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,created_at TEXT NOT NULL,name TEXT NOT NULL,email TEXT NOT NULL,phone TEXT NOT NULL,address TEXT NOT NULL,city TEXT NOT NULL,state TEXT NOT NULL,pin TEXT NOT NULL,gstin TEXT,subtotal_paise INTEGER NOT NULL,shipping_paise INTEGER NOT NULL,total_paise INTEGER NOT NULL,status TEXT NOT NULL DEFAULT 'New',payment_status TEXT NOT NULL DEFAULT 'Not collected',courier TEXT,tracking TEXT,request_key TEXT UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS order_items(order_id TEXT NOT NULL REFERENCES orders(id),sku TEXT NOT NULL REFERENCES products(sku),name TEXT NOT NULL,qty INTEGER NOT NULL CHECK(qty>0),price_paise INTEGER NOT NULL,PRIMARY KEY(order_id,sku));
CREATE TABLE IF NOT EXISTS leads(id TEXT PRIMARY KEY,created_at TEXT NOT NULL,type TEXT NOT NULL,name TEXT NOT NULL,email TEXT NOT NULL,phone TEXT NOT NULL,city TEXT NOT NULL,state TEXT NOT NULL,company TEXT,requirement TEXT,message TEXT,status TEXT NOT NULL DEFAULT 'New',notes TEXT);
CREATE TABLE IF NOT EXISTS stock_moves(id INTEGER PRIMARY KEY,created_at TEXT NOT NULL,sku TEXT NOT NULL REFERENCES products(sku),qty INTEGER NOT NULL,reason TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS audit_log(id INTEGER PRIMARY KEY,created_at TEXT NOT NULL,action TEXT NOT NULL,entity TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS rate_limit(k TEXT PRIMARY KEY,n INTEGER NOT NULL,expires INTEGER NOT NULL);");
}catch(Throwable $e){error_log('CC database initialization failed');fail(503,'Database unavailable');}
function run(string $sql,array $p=[]): PDOStatement {global $db;$s=$db->prepare($sql);$s->execute($p);return $s;}
function now():string{return gmdate('c');}
function uid(string $prefix):string{return $prefix.bin2hex(random_bytes(10));}
function body():array {if((int)($_SERVER['CONTENT_LENGTH']??0)>65536)fail(413,'Request too large');$raw=file_get_contents('php://input',false,null,0,65537);if(strlen($raw)>65536)fail(413,'Request too large');try{$x=json_decode($raw?:'{}',true,32,JSON_THROW_ON_ERROR);}catch(Throwable $e){fail(400,'Invalid JSON');}if(!is_array($x))fail(400,'Invalid request');return $x;}
function str(array $d,string $k,int $max=120,bool $required=true):string {if(isset($d[$k])&&!is_string($d[$k]))fail(422,'Invalid '.$k);$v=trim($d[$k]??'');if(($required&&$v==='')||strlen($v)>$max)fail(422,'Invalid '.$k);return $v;}
function num(array $d,string $k,int $min,int $max):int {if(!isset($d[$k])||!is_int($d[$k])||$d[$k]<$min||$d[$k]>$max)fail(422,'Invalid '.$k);return $d[$k];}
function email(array $d):string{$v=str($d,'email',254);if(!filter_var($v,FILTER_VALIDATE_EMAIL))fail(422,'Invalid email');return $v;}
function phone(array $d):string{$v=str($d,'phone',10);if(!preg_match('/^[0-9]{10}$/D',$v))fail(422,'Invalid mobile');return $v;}
function originCheck():void {if(!empty($_SERVER['HTTP_ORIGIN'])){$allowed=getenv('CC_ORIGIN');if(!$allowed||!hash_equals($allowed,$_SERVER['HTTP_ORIGIN']))fail(403,'Origin not allowed');}}
function rate(string $scope,int $limit,int $seconds):void {global $db;$key=hash('sha256',$scope.'|'.($_SERVER['REMOTE_ADDR']??'unknown'));$time=time();run('DELETE FROM rate_limit WHERE expires<?',[$time]);run('INSERT INTO rate_limit(k,n,expires) VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n=n+1',[$key,$time+$seconds]);$n=(int)run('SELECT n FROM rate_limit WHERE k=?',[$key])->fetchColumn();if($n>$limit)fail(429,'Too many requests');}
function admin():void {if(empty($_SESSION['owner'])||time()-(int)($_SESSION['last']??0)>1800){$_SESSION=[];fail(401,'Sign in required');}$_SESSION['last']=time();}
function csrf():void {if(!hash_equals($_SESSION['csrf']??'!',$_SERVER['HTTP_X_CSRF_TOKEN']??''))fail(403,'Invalid CSRF token');}
function audit(string $action,string $entity):void {run('INSERT INTO audit_log(created_at,action,entity) VALUES(?,?,?)',[now(),$action,$entity]);}
function begin():void {global $db;$db->exec('BEGIN IMMEDIATE');}
function commit():void {global $db;$db->exec('COMMIT');}
function rollback():void {global $db;try{$db->exec('ROLLBACK');}catch(Throwable $e){}}
$method=$_SERVER['REQUEST_METHOD']??'GET';$action=$_GET['action']??'catalogue';
if($method==='POST')originCheck();
try{
if($method==='GET'&&$action==='catalogue')reply(200,['products'=>run('SELECT sku,name,category,price_paise,stock,pack_size,description FROM products WHERE active=1 ORDER BY name')->fetchAll()]);
if($method==='POST'&&$action==='login'){rate('login',5,900);$d=body();if(!password_verify(str($d,'password',256),$hash))fail(401,'Invalid credentials');session_regenerate_id(true);$_SESSION=['owner'=>true,'last'=>time(),'csrf'=>bin2hex(random_bytes(32))];audit('login','owner');reply(200,['csrf'=>$_SESSION['csrf']]);}
if($method==='GET'&&$action==='session'){admin();reply(200,['csrf'=>$_SESSION['csrf']]);}
if($method==='POST'&&$action==='logout'){admin();csrf();$_SESSION=[];session_destroy();reply(200,['ok'=>true]);}
if($method==='POST'&&$action==='enquiry'){rate('enquiry',10,3600);$d=body();$type=str($d,'type');if(!in_array($type,['Franchise','Wholesale / B2B','Distributorship','Workshop','Roasting & manufacturing','General enquiry'],true))fail(422,'Invalid enquiry type');$id=uid('L-');run('INSERT INTO leads(id,created_at,type,name,email,phone,city,state,company,requirement,message) VALUES(?,?,?,?,?,?,?,?,?,?,?)',[$id,now(),$type,str($d,'name'),email($d),phone($d),str($d,'city'),str($d,'state'),str($d,'company',180,false),str($d,'requirement',300,false),str($d,'message',1500,false)]);reply(201,['reference'=>$id]);}
if($method==='POST'&&$action==='order'){
// Opt-in internal order testing only. Never charge a card or promise fulfilment.
if(getenv('CC_ENABLE_TEST_ORDERS')!=='1')fail(503,'Order acceptance disabled pending launch');
rate('order',10,3600);$d=body();$key=str($d,'request_key',100);if(!preg_match('/^[a-zA-Z0-9_-]{24,100}$/D',$key))fail(422,'Invalid request key');
$name=str($d,'name');$email=email($d);$phone=phone($d);$address=str($d,'address',250);$city=str($d,'city');$state=str($d,'state');$pin=str($d,'pin',6);$gstin=str($d,'gstin',15,false);
if(!preg_match('/^[1-9][0-9]{5}$/D',$pin))fail(422,'Invalid PIN');
if(empty($d['items'])||!is_array($d['items'])||count($d['items'])>30)fail(422,'Invalid items');
$items=[];foreach($d['items'] as $i){if(!is_array($i))fail(422,'Invalid item');$sku=str($i,'sku',60);$qty=num($i,'qty',1,100);if(isset($items[$sku]))fail(422,'Duplicate SKU');$items[$sku]=$qty;}
begin();$old=run('SELECT id FROM orders WHERE request_key=?',[$key])->fetch();if($old){commit();reply(200,['reference'=>$old['id'],'test_only'=>true]);}
$rows=[];$sub=0;foreach($items as $sku=>$qty){$p=run('SELECT * FROM products WHERE sku=? AND active=1',[$sku])->fetch();if(!$p||(int)$p['stock']<$qty){rollback();fail(409,'Stock unavailable');}$sub+=(int)$p['price_paise']*$qty;$rows[]=[$p,$qty];}
$shipping=(int)(getenv('CC_TEST_SHIPPING_PAISE')?:6500);if($shipping<0||$shipping>100000){rollback();fail(503,'Invalid shipping configuration');}
$id=uid('CC-');run('INSERT INTO orders(id,created_at,name,email,phone,address,city,state,pin,gstin,subtotal_paise,shipping_paise,total_paise,request_key) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',[$id,now(),$name,$email,$phone,$address,$city,$state,$pin,$gstin,$sub,$shipping,$sub+$shipping,$key]);
foreach($rows as [$p,$qty]){run('INSERT INTO order_items(order_id,sku,name,qty,price_paise) VALUES(?,?,?,?,?)',[$id,$p['sku'],$p['name'],$qty,$p['price_paise']]);run('UPDATE products SET stock=stock-? WHERE sku=?',[$qty,$p['sku']]);run('INSERT INTO stock_moves(created_at,sku,qty,reason) VALUES(?,?,?,?)',[now(),$p['sku'],-$qty,$id]);}
commit();reply(201,['reference'=>$id,'total_paise'=>$sub+$shipping,'test_only'=>true]);}
if(str_starts_with($action,'owner_')){admin();if($method==='POST')csrf();
if($method==='GET'&&$action==='owner_overview')reply(200,['products'=>run('SELECT * FROM products ORDER BY name')->fetchAll(),'orders'=>run('SELECT * FROM orders ORDER BY created_at DESC LIMIT 500')->fetchAll(),'leads'=>run('SELECT * FROM leads ORDER BY created_at DESC LIMIT 500')->fetchAll(),'stock_moves'=>run('SELECT * FROM stock_moves ORDER BY id DESC LIMIT 500')->fetchAll()]);
if($method==='POST'&&$action==='owner_product'){$d=body();$sku=str($d,'sku',60);if(!preg_match('/^[A-Za-z0-9_-]+$/D',$sku))fail(422,'Invalid SKU');$name=str($d,'name');$cat=str($d,'category');if(!in_array($cat,['Roasted beans','Filter coffee','FMCG','Equipment'],true))fail(422,'Invalid category');$price=num($d,'price_paise',0,100000000);$pack=str($d,'pack_size');$desc=str($d,'description',1000);$active=num($d,'active',0,1);$hsn=str($d,'hsn',12,false);$gst=isset($d['gst_basis_points'])?num($d,'gst_basis_points',0,10000):null;
begin();run('INSERT INTO products(sku,name,category,price_paise,stock,pack_size,description,active,hsn,gst_basis_points) VALUES(?,?,?,?,0,?,?,?,?,?) ON CONFLICT(sku) DO UPDATE SET name=excluded.name,category=excluded.category,price_paise=excluded.price_paise,pack_size=excluded.pack_size,description=excluded.description,active=excluded.active,hsn=excluded.hsn,gst_basis_points=excluded.gst_basis_points',[$sku,$name,$cat,$price,$pack,$desc,$active,$hsn,$gst]);audit('product_upsert',$sku);commit();reply(200,['ok'=>true]);}
if($method==='POST'&&$action==='owner_stock'){$d=body();$sku=str($d,'sku',60);$qty=num($d,'qty',-1000000,1000000);$reason=str($d,'reason',200);if($qty===0)fail(422,'Zero stock adjustment');begin();$s=run('UPDATE products SET stock=stock+? WHERE sku=? AND stock+?>=0',[$qty,$sku,$qty]);if(!$s->rowCount()){rollback();fail(409,'Invalid SKU or stock');}run('INSERT INTO stock_moves(created_at,sku,qty,reason) VALUES(?,?,?,?)',[now(),$sku,$qty,$reason]);audit('stock_adjust',$sku);commit();reply(200,['ok'=>true]);}
if($method==='POST'&&$action==='owner_lead'){$d=body();$id=str($d,'id',60);$status=str($d,'status');$notes=str($d,'notes',2000,false);if(!in_array($status,['New','Contacted','Qualified','Confirmed','Closed','Not proceeding'],true))fail(422,'Invalid status');begin();$s=run('UPDATE leads SET status=?,notes=? WHERE id=?',[$status,$notes,$id]);if(!$s->rowCount()){rollback();fail(404,'Lead not found');}audit('lead_update',$id);commit();reply(200,['ok'=>true]);}
if($method==='POST'&&$action==='owner_order'){$d=body();$id=str($d,'id',60);$status=str($d,'status');$courier=str($d,'courier',100,false);$tracking=str($d,'tracking',100,false);begin();$o=run('SELECT status FROM orders WHERE id=?',[$id])->fetch();if(!$o){rollback();fail(404,'Order not found');}$allowed=['New'=>['New','Confirmed','Cancelled'],'Confirmed'=>['Confirmed','Packed','Cancelled'],'Packed'=>['Packed','Shipped','Cancelled'],'Shipped'=>['Shipped','Delivered'],'Delivered'=>['Delivered'],'Cancelled'=>['Cancelled']];if(!in_array($status,$allowed[$o['status']]??[],true)){rollback();fail(409,'Invalid order transition');}
if($status==='Cancelled'&&$o['status']!=='Cancelled'){foreach(run('SELECT sku,qty FROM order_items WHERE order_id=?',[$id])->fetchAll() as $i){run('UPDATE products SET stock=stock+? WHERE sku=?',[$i['qty'],$i['sku']]);run('INSERT INTO stock_moves(created_at,sku,qty,reason) VALUES(?,?,?,?)',[now(),$i['sku'],$i['qty'],'Cancellation '.$id]);}}
run('UPDATE orders SET status=?,courier=?,tracking=? WHERE id=?',[$status,$courier,$tracking,$id]);audit('order_update',$id);commit();reply(200,['ok'=>true]);}
}
fail(404,'Endpoint not found');
}catch(Throwable $e){rollback();error_log('CC API request failed: '.get_class($e));fail(500,'Request failed');}
