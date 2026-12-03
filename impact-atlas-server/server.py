"""Impact Atlas server-side development starter. Synthetic data only."""
import os, re, json, secrets, sqlite3, time, getpass, argparse
from pathlib import Path
from datetime import timedelta
from collections import defaultdict, deque
from flask import Flask, request, jsonify, session, g, abort, send_from_directory
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.middleware.proxy_fix import ProxyFix

ROOT=Path(__file__).resolve().parent
COUNTRIES={"Kenya","Tanzania","Uganda","Rwanda","Zambia"}
ROLES={"Administrator","Country Manager","Data Entry","Viewer"}
STATES={"Draft","Submitted","Approved","Returned"}
def create_app(db_path=None, secret=None, local=False):
    app=Flask(__name__,static_folder=None)
    app.config.update(SECRET_KEY=secret or os.environ.get("ATLAS_SECRET"),
        SESSION_COOKIE_HTTPONLY=True,SESSION_COOKIE_SAMESITE="Strict",
        SESSION_COOKIE_SECURE=not local,PERMANENT_SESSION_LIFETIME=timedelta(hours=2),
        MAX_CONTENT_LENGTH=2_000_000,DATABASE=str(db_path or os.environ.get("ATLAS_DB",ROOT/"atlas.sqlite3")))
    if not app.secret_key or len(app.secret_key)<32: raise RuntimeError("Set ATLAS_SECRET to a random value of at least 32 characters.")
    attempts=defaultdict(deque)
    def db():
        if "db" not in g:
            g.db=sqlite3.connect(app.config["DATABASE"],timeout=10)
            g.db.row_factory=sqlite3.Row
            g.db.execute("PRAGMA foreign_keys=ON")
        return g.db
    @app.teardown_appcontext
    def close(_):
        if "db" in g:g.db.close()
    with app.app_context():
        db().executescript("""
        CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, role TEXT NOT NULL, country TEXT);
        CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY,country TEXT NOT NULL,site TEXT NOT NULL,period TEXT NOT NULL,indicator TEXT NOT NULL,target REAL NOT NULL CHECK(target>0),actual REAL NOT NULL CHECK(actual>=0),state TEXT NOT NULL DEFAULT 'Draft',version INTEGER NOT NULL DEFAULT 1);
        CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,utc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,actor TEXT NOT NULL,action TEXT NOT NULL,record_id TEXT NOT NULL,detail TEXT NOT NULL);
        """);db().commit()
    def error(message,status=400):return jsonify(error=message),status
    @app.errorhandler(400)
    @app.errorhandler(403)
    @app.errorhandler(404)
    @app.errorhandler(413)
    def bad(e):return error(e.description,e.code)
    @app.after_request
    def headers(resp):
        resp.headers["Cache-Control"]="no-store"
        resp.headers["X-Content-Type-Options"]="nosniff"
        resp.headers["X-Frame-Options"]="DENY"
        resp.headers["Referrer-Policy"]="no-referrer"
        resp.headers["Content-Security-Policy"]="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
        return resp
    def current():
        uid=session.get("uid")
        return db().execute("SELECT id,username,role,country FROM users WHERE id=?",(uid,)).fetchone() if uid else None
    def who():
        u=current()
        if not u:abort(403,description="Authentication required.")
        return u
    def csrf():
        token=session.get("csrf")
        if not token or not secrets.compare_digest(token,request.headers.get("X-CSRF-Token","")):abort(403,description="Invalid CSRF token.")
    def payload():
        v=request.get_json(silent=True)
        if not isinstance(v,dict):abort(400,description="JSON object required.")
        return v
    def allowed(u,country):return u["role"]=="Administrator" or u["country"]==country
    def audit(u,action,rid,detail=""):
        db().execute("INSERT INTO audit(actor,action,record_id,detail) VALUES(?,?,?,?)",(u["username"],action,rid,detail))
    def clean(p):
        import math
        vals={}
        for k,limit in [("id",100),("country",30),("site",70),("period",7),("indicator",65)]:
            v=p.get(k)
            if not isinstance(v,str) or not v.strip() or len(v)>limit:raise ValueError("Invalid "+k)
            vals[k]=v.strip()
        if vals["country"] not in COUNTRIES or not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])",vals["period"]):raise ValueError("Invalid country or period")
        for k in ("target","actual"):
            v=p.get(k)
            if isinstance(v,bool) or not isinstance(v,(float,int)) or not math.isfinite(v) or v<0 or (k=="target" and v==0):raise ValueError("Invalid "+k)
            vals[k]=v
        return vals
    @app.get("/")
    def home():return send_from_directory(ROOT,"console.html")
    @app.get("/console.js")
    def js():return send_from_directory(ROOT,"console.js")
    @app.get("/console.css")
    def css():return send_from_directory(ROOT,"console.css")
    @app.get("/api/session")
    def info():
        u=current()
        if not session.get("csrf"):session["csrf"]=secrets.token_urlsafe(32)
        return jsonify(user=dict(u) if u else None,csrf=session["csrf"])
    @app.post("/api/login")
    def login():
        csrf();p=payload();ip=request.remote_addr or "unknown";now=time.monotonic()
        q=attempts[ip]
        while q and q[0]<now-300:q.popleft()
        if len(q)>=10:return error("Too many attempts. Try again later.",429)
        name=p.get("username","");password=p.get("password","")
        if not isinstance(name,str) or not isinstance(password,str) or len(name)>100 or len(password)>256:return error("Invalid credentials.",401)
        u=db().execute("SELECT * FROM users WHERE username=?",(name,)).fetchone()
        if not u or not check_password_hash(u["password_hash"],password):
            q.append(now);return error("Invalid credentials.",401)
        q.clear();session.clear();session.permanent=True;session["uid"]=u["id"];session["csrf"]=secrets.token_urlsafe(32)
        return jsonify(user={k:u[k] for k in ("id","username","role","country")},csrf=session["csrf"])
    @app.post("/api/logout")
    def logout():csrf();session.clear();return jsonify(ok=True)
    @app.get("/api/records")
    def list_records():
        u=who()
        q="SELECT * FROM records";args=()
        if u["role"]!="Administrator":q+=" WHERE country=?";args=(u["country"],)
        return jsonify(records=[dict(r) for r in db().execute(q+" ORDER BY id LIMIT 10000",args)])
    @app.post("/api/records")
    def create_record():
        u=who();csrf()
        if u["role"]=="Viewer":return error("Read-only role.",403)
        try:r=clean(payload())
        except ValueError as e:return error(str(e))
        if not allowed(u,r["country"]):return error("Country access denied.",403)
        try:
            with db():
                db().execute("INSERT INTO records(id,country,site,period,indicator,target,actual) VALUES(:id,:country,:site,:period,:indicator,:target,:actual)",r);audit(u,"create",r["id"])
        except sqlite3.IntegrityError:return error("Duplicate record ID.",409)
        return jsonify(ok=True),201
    @app.patch("/api/records/<rid>")
    def change_record(rid):
        u=who();csrf();p=payload()
        if u["role"]=="Viewer":return error("Read-only role.",403)
        r=db().execute("SELECT * FROM records WHERE id=?",(rid,)).fetchone()
        if not r:return error("Record not found.",404)
        if not allowed(u,r["country"]):return error("Country access denied.",403)
        if p.get("version")!=r["version"]:return error("Record changed; reload before editing.",409)
        action=p.get("action");state=r["state"];target=r["target"];actual=r["actual"]
        if action=="edit" and state in {"Draft","Returned"}:
            try:v=clean({**dict(r),"target":p.get("target"),"actual":p.get("actual")});target=v["target"];actual=v["actual"]
            except ValueError as e:return error(str(e))
        elif action=="submit" and state in {"Draft","Returned"}:state="Submitted"
        elif action in {"approve","return"} and state=="Submitted" and u["role"] in {"Administrator","Country Manager"}:state="Approved" if action=="approve" else "Returned"
        else:return error("Transition not permitted.",403)
        with db():
            updated=db().execute("UPDATE records SET state=?,target=?,actual=?,version=version+1 WHERE id=? AND version=?",(state,target,actual,rid,r["version"]))
            if updated.rowcount!=1:return error("Record changed; reload before editing.",409)
            audit(u,action,rid,json.dumps({"before":dict(r),"after":{"state":state,"target":target,"actual":actual}}))
        return jsonify(ok=True)
    @app.get("/api/audit")
    def get_audit():
        u=who()
        if u["role"]!="Administrator":return error("Administrator only.",403)
        return jsonify(events=[dict(r) for r in db().execute("SELECT * FROM audit ORDER BY id DESC LIMIT 500")])
    def add_user(name,password,role,country=None):
        if role not in ROLES or (role!="Administrator" and country not in COUNTRIES):raise ValueError("Invalid role/country.")
        if not re.fullmatch(r"[A-Za-z0-9_.-]{3,64}",name) or len(password)<12 or len(password)>256:raise ValueError("Username 3–64 safe characters; password 12–256 characters.")
        with app.app_context(),db() as conn:conn.execute("INSERT INTO users(username,password_hash,role,country) VALUES(?,?,?,?)",(name,generate_password_hash(password),role,country))
    app.add_atlas_user=add_user
    return app

def main():
    p=argparse.ArgumentParser();p.add_argument("--local",action="store_true",help="Development HTTP on loopback only");sub=p.add_subparsers(dest="cmd",required=True)
    u=sub.add_parser("add-user");u.add_argument("username");u.add_argument("role",choices=sorted(ROLES));u.add_argument("--country",choices=sorted(COUNTRIES))
    sub.add_parser("serve");b=sub.add_parser("backup");b.add_argument("output")
    args=p.parse_args();app=create_app(local=args.local)
    if args.cmd=="add-user":app.add_atlas_user(args.username,getpass.getpass("Password: "),args.role,args.country)
    elif args.cmd=="backup":
        out=Path(args.output).resolve();source=Path(app.config["DATABASE"]).resolve()
        if out==source or out.exists():raise RuntimeError("Backup destination must be a new file.")
        fd=os.open(out,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600);os.close(fd)
        with sqlite3.connect(source) as src,sqlite3.connect(out) as dst:src.backup(dst)
        print("SQLite snapshot created; store securely.")
    else:
        if not args.local:raise RuntimeError("Use a production WSGI server behind HTTPS; --local is loopback development only.")
        app.run(host="127.0.0.1",port=8000,debug=False)
if __name__=="__main__":main()
