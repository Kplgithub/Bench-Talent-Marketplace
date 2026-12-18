# Server par deploy (IP par, bina domain aur bina SSL)

Ye guide server **168.144.21.227** (Ubuntu, nginx pehle se installed) ke liye hai.
Har step ke commands server par SSH karke copy-paste kijiye, upar se neeche, ek ke baad ek.

Site in addresses par chalegi:

| Kya | Address |
| --- | --- |
| Website | http://168.144.21.227.nip.io |
| Admin panel | http://admin.168.144.21.227.nip.io |

`nip.io` ek free naam hai jo apne aap 168.144.21.227 par point karta hai, isliye domain kharidne ki zaroorat nahi.
Admin panel ko alag address chahiye (`admin.` se shuru), isi liye nip.io use kar rahe hain. Seedha IP kholne par nginx website address par bhej dega.

Kaun kya chalata hai:

| Program | Port | PM2 naam |
| --- | --- | --- |
| Website (Next.js) | 3000 | `benchhire-web` |
| API + chat (Express, Socket.io) | 4000 | `benchhire-api` |
| Database (PostgreSQL) | 5432 | system service |
| nginx | 80 | system service, 3000 aur 4000 ko bahar dikhata hai |

---

## 1. Server taiyaar karna (sirf pehli baar)

```bash
sudo apt update
sudo apt install -y git curl build-essential postgresql postgresql-contrib
```

Node 22 (NodeSource se):

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
node -v        # v22.x dikhna chahiye
sudo npm install -g pm2
```

Agar server ki RAM 2 GB se kam hai to build ke time memory khatam ho sakti hai. Tab 2 GB swap bana lijiye (RAM dekhne ke liye `free -h`):

```bash
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

## 2. Database banana (sirf pehli baar)

Pehle apna ek database password chuniye aur neeche `DB_PASS` me daaliye (sirf letters aur numbers rakhiye, `@ : / #` mat daaliye):

```bash
DB_PASS='YahanApnaStrongPassword123'
sudo -u postgres psql -c "CREATE ROLE bench LOGIN PASSWORD '$DB_PASS';"
sudo -u postgres createdb -O bench benchhire
sudo -u postgres psql -d benchhire -c "CREATE EXTENSION IF NOT EXISTS citext; CREATE EXTENSION IF NOT EXISTS pgcrypto;"
```

Ye password step 4 me `.env` me bhi lagega, isliye isi terminal me aage badhiye (ya password yaad rakhiye).

## 3. Code server par laana (sirf pehli baar)

Repo private hai, isliye server ke liye ek "deploy key" banti hai (sirf padhne ki permission):

```bash
ssh-keygen -t ed25519 -C "bench-server" -f ~/.ssh/bench_deploy -N ""
cat ~/.ssh/bench_deploy.pub
```

Jo line print hui use copy kijiye. GitHub par repo kholiye: **Settings > Deploy keys > Add deploy key**, title "server", key paste kijiye, "Allow write access" **mat** lagaiye, Save.

Phir:

```bash
cat >> ~/.ssh/config <<'EOF'
Host github-bench
  HostName github.com
  User git
  IdentityFile ~/.ssh/bench_deploy
EOF
chmod 600 ~/.ssh/config
cd ~
git clone git@github-bench:kplgithub/bench-talent-marketplace.git
cd ~/bench-talent-marketplace
```

(Pehli baar "Are you sure you want to continue connecting" pooche to `yes` likhiye.)

## 4. `.env` file banana (sirf pehli baar)

Neeche wala poora block ek saath paste kijiye. Ye `.env` bana dega, JWT secret apne aap random ban jayega, aur step 2 wala `DB_PASS` use hoga.
Pehle `SEED_ADMIN_EMAIL` aur `SEED_ADMIN_PASSWORD` apne hisaab se badal lijiye (yahi admin login hoga).

```bash
cd ~/bench-talent-marketplace
cat > .env <<EOF
BRAND_NAME=Unbench
NEXT_PUBLIC_BRAND_NAME=Unbench

NODE_ENV=production
API_PORT=4000
DATABASE_URL=postgres://bench:${DB_PASS}@localhost:5432/benchhire
JWT_SECRET=$(openssl rand -hex 32)
PUBLIC_SITE_URL=http://168.144.21.227.nip.io
CORS_ORIGINS=http://168.144.21.227.nip.io,http://admin.168.144.21.227.nip.io
COOKIE_SECURE=false
RUN_JOBS=true
AUTH_RATE_LIMIT=30
CHAT_EMAIL_THROTTLE_MINUTES=15

API_URL=http://127.0.0.1:4000
NEXT_PUBLIC_API_URL=
NEXT_PUBLIC_SITE_URL=http://168.144.21.227.nip.io
ADMIN_HOST=

SMTP_URL=
MAIL_FROM="Unbench <no-reply@example.com>"

S3_BUCKET=
S3_REGION=ap-south-1
S3_ENDPOINT=
S3_ACCESS_KEY_ID=
S3_SECRET_ACCESS_KEY=
LOCAL_STORAGE_DIR=$HOME/bench-storage

RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
NEXT_PUBLIC_RAZORPAY_KEY_ID=

PEID_API_BASE_URL=
PEID_API_KEY=
PEID_COMPLETE_URL=https://peid.in/complete

SEED_ADMIN_EMAIL=admin@example.com
SEED_ADMIN_PASSWORD=Admin@12345
SEED_DEMO=false
EOF
mkdir -p ~/bench-storage
chmod 600 .env
ln -sf ../../.env apps/api/.env
ln -sf ../../.env apps/web/.env
grep DATABASE_URL .env     # check: password sahi aaya ho, khali na ho
```

Aakhri do `ln` lines zaroori hain: API aur website dono apne folder me `.env` dhoondhte hain, ye links unhe root wali `.env` dikha dete hain.

Har key ka matlab:

| Key | Kya dalna hai | Khali chhod sakte hain? |
| --- | --- | --- |
| `BRAND_NAME`, `NEXT_PUBLIC_BRAND_NAME` | Site ka naam | Nahi (Unbench rehne dijiye) |
| `NODE_ENV` | `production` | Nahi |
| `API_PORT` | 4000 | Nahi |
| `DATABASE_URL` | Step 2 ka user/password | Nahi |
| `JWT_SECRET` | Login ke liye lamba random text (apne aap bana) | Nahi. Baad me badla to sab logout ho jayenge |
| `PUBLIC_SITE_URL` | Website address (emails ke links me jata hai) | Nahi |
| `CORS_ORIGINS` | Website aur admin dono address, comma se | Nahi |
| `COOKIE_SECURE` | `false` jab tak SSL (https) nahi hai. Https lagne ke baad `true` | Nahi. Abhi `false` hi chahiye, warna login nahi hoga |
| `COOKIE_DOMAIN` | Abhi mat daaliye | Haan |
| `RUN_JOBS` | `true` (month-end refund wala kaam chalata hai) | Nahi |
| `AUTH_RATE_LIMIT` | 15 minute me ek IP se kitne login try | Haan (default 30) |
| `CHAT_EMAIL_THROTTLE_MINUTES` | Chat email kitni der me ek baar | Haan (default 15) |
| `API_URL` | Website server API tak kaise pahunche: `http://127.0.0.1:4000` | Nahi |
| `NEXT_PUBLIC_API_URL` | **Khali** rakhiye, browser usi address se API aur chat chalata hai | Haan, khali hi rakhna hai |
| `NEXT_PUBLIC_SITE_URL` | Website address (SEO, sitemap) | Nahi |
| `ADMIN_HOST` | Khali. `admin.` se shuru hone wala address apne aap admin hai | Haan |
| `SMTP_URL`, `MAIL_FROM` | Email server. Khali = emails bhejte nahi, sirf Admin > Email templates me log hote hain | Haan |
| `S3_*` | File storage bucket. Khali = files `LOCAL_STORAGE_DIR` folder me | Haan |
| `LOCAL_STORAGE_DIR` | Uploads ka folder (`~/bench-storage`). Isko kabhi delete mat kijiye | Nahi (jab S3 khali hai) |
| `RAZORPAY_*` | Razorpay keys. Khali = payments mock mode me | Haan |
| `PEID_API_BASE_URL`, `PEID_API_KEY` | Khali = PEID mock | Haan |
| `PEID_COMPLETE_URL` | PEID complete karne ka link | Haan (default chalega) |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | Pehla admin login. Sirf pehli baar banta hai | Nahi, apna strong password daaliye |
| `GEOIP_DB_PATH` | Visitor ki city ke liye free city file ka path (neeche "Visitor cities" dekhiye) | Haan. Khali = Admin > Leads & demand me city "Unknown" |
| `SEED_DEMO` | `false` = khali site (demo companies nahi). `true` = demo companies/developers bhi aayenge | Nahi |

Baaki optional keys (Google/LinkedIn login, WhatsApp/SMS) `.env.example` me hain. Unke bina buttons aur messages safe "logged" mode me rehte hain. Google/LinkedIn keys kaise banani hain, neeche "Google aur LinkedIn login" section me hai.

## 5. Install, build, database tables (sirf pehli baar)

```bash
cd ~/bench-talent-marketplace
npm ci
npm run build          # shared, phir API, phir website (5-10 minute lag sakte hain)
npm run migrate        # database tables
npm run seed           # skills, settings aur admin user (SEED_DEMO=true ho to demo data bhi)
```

Seed ke end me `[seed] done` dikhna chahiye.

## 6. PM2 se chalana (sirf pehli baar)

```bash
cd ~/bench-talent-marketplace
pm2 start deploy/ecosystem.config.cjs
pm2 save
pm2 startup systemd
```

`pm2 startup` ek `sudo env PATH=...` wali line print karega. **Woh line copy karke chalaiye**, taaki server restart hone par site apne aap chal jaye.

Check:

```bash
pm2 status                                   # dono "online" hone chahiye
curl -s http://127.0.0.1:4000/api/public/stats   # JSON aana chahiye
curl -sI http://127.0.0.1:3000 | head -1         # HTTP/1.1 200 OK
```

## 7. nginx lagana (sirf pehli baar)

```bash
cd ~/bench-talent-marketplace
sudo cp deploy/nginx-ip.conf /etc/nginx/sites-available/benchhire
sudo ln -sf /etc/nginx/sites-available/benchhire /etc/nginx/sites-enabled/benchhire
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

`nginx -t` me "syntax is ok" aur "test is successful" aana chahiye.

nginx `/api/` aur `/socket.io/` (chat) ko API (4000) par bhejta hai, baaki sab website (3000) par. Website aur admin dono address isi ek config me hain.

Agar server par firewall (ufw) on hai to port 80 kholiye:

```bash
sudo ufw status
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx HTTP'
```

(Hosting company ke panel me bhi koi firewall ho to wahan port 80 allow hona chahiye.)

Ab browser me kholiye:

- Website: http://168.144.21.227.nip.io
- Admin: http://admin.168.144.21.227.nip.io (step 4 wala admin email/password)


---

## Naya code daalna (update / redeploy)

Jab bhi GitHub `main` par naya code merge ho:

```bash
cd ~/bench-talent-marketplace
git pull
bash deploy/deploy.sh
```

`deploy.sh` ye sab karta hai: `npm ci`, build, migrate, seed (sirf jo missing hai, kuch duplicate nahi hota), phir `pm2` se dono apps reload.

Agar `.env` badla hai: `NEXT_PUBLIC_*` wali key badli ho to `bash deploy/deploy.sh` dobara chalaiye (website build me ye values judti hain). Baaki keys ke liye sirf:

```bash
pm2 reload deploy/ecosystem.config.cjs --update-env
```

## Visitor cities (Admin > Leads & demand, optional)

Admin ke "Leads & demand" page par city tabhi dikhti hai jab server par ek free city file ho (DB-IP "IP to City Lite", free, CC BY 4.0). Ek baar:

```bash
mkdir -p ~/bench-geo
curl -fL "https://download.db-ip.com/free/dbip-city-lite-$(date +%Y-%m).mmdb.gz" | gunzip > ~/bench-geo/dbip-city-lite.mmdb
```

Phir `.env` me `GEOIP_DB_PATH=/home/<user>/bench-geo/dbip-city-lite.mmdb` (apna poora path) daaliye aur `pm2 reload deploy/ecosystem.config.cjs --update-env` chalaiye. Mahine me ek baar same curl dobara chala sakte hain (nayi file), zaroori nahi. Visitor ka IP address kabhi save nahi hota, sirf city.

## Logs dekhna

```bash
pm2 status                       # kaun chal raha hai
pm2 logs                         # dono ke live logs (Ctrl+C se bahar)
pm2 logs benchhire-api --lines 100
pm2 logs benchhire-web --lines 100
pm2 restart benchhire-api        # sirf API restart
sudo tail -n 50 /var/log/nginx/error.log
sudo systemctl status postgresql
```

Common problems:

| Dikkat | Kya check karein |
| --- | --- |
| Browser me "502 Bad Gateway" | `pm2 status` me app online hai? `pm2 logs` me error |
| Login karke bhi logout jaisa dikhe | `.env` me `COOKIE_SECURE=false` hai? Phir `pm2 reload deploy/ecosystem.config.cjs --update-env` |
| Chat live update nahi hota | nginx config me `/socket.io/` block hai? `NEXT_PUBLIC_API_URL` khali hai? (badla ho to `bash deploy/deploy.sh`) |
| nginx ka default page hi dikhe | `/etc/nginx/sites-enabled/default` hata diya? `sudo nginx -t && sudo systemctl reload nginx` |
| Build ke time "Killed" ya memory error | Step 1 wala swap banaiye |
| API log me "Missing env var JWT_SECRET" | `apps/api/.env` link bana hai? (step 4 ki `ln` lines) |

## Google aur LinkedIn login (optional)

Keys nahi daali to login/signup par Google aur LinkedIn buttons dikhte hi nahi. Email + password wala login hamesha chalta hai.
Admin kabhi Google/LinkedIn se login nahi karta, admin sirf apne admin address par password se.

Kaise chalta hai:
- Jiska account pehle se hai (same email) wo seedha login ho jata hai.
- Naya banda signup form par aata hai, email Google/LinkedIn se bhar jaata hai (badal nahi sakta), wo company name bharta hai, password nahi chahiye.
- Gmail, Yahoo jaise personal email mana hain (normal signup jaisa hi rule).

Neeche `<SITE>` matlab aapka `PUBLIC_SITE_URL`, jaise Mac par `http://localhost:3000`.

**Google keys**
1. https://console.cloud.google.com par jaiye, upar se naya project banaiye (naam: Unbench).
2. "Google Auth Platform" (ya "APIs & Services > OAuth consent screen") kholiye. App name Unbench, support email aapka, User type "External". Save.
3. "Clients" (ya "Credentials") > "Create client" > Application type "Web application".
4. "Authorized redirect URIs" me daaliye: `<SITE>/api/auth/oauth/google/callback`
5. Create dabaiye. Client ID aur Client secret `.env` me `GOOGLE_CLIENT_ID` aur `GOOGLE_CLIENT_SECRET` me daaliye.
6. Consent screen ko "Publish app" (In production) kar dijiye, warna sirf test users login kar payenge.

**LinkedIn keys**
1. https://www.linkedin.com/developers/apps par "Create app". App name Unbench, LinkedIn Page aapki company page (zaroori hai), logo daaliye.
2. "Products" tab me "Sign In with LinkedIn using OpenID Connect" add kijiye.
3. "Auth" tab me "Authorized redirect URLs" me daaliye: `<SITE>/api/auth/oauth/linkedin/callback`
4. Wahi "Auth" tab se Client ID aur Primary Client Secret `.env` me `LINKEDIN_CLIENT_ID` aur `LINKEDIN_CLIENT_SECRET` me daaliye.

Keys daalne ke baad API restart kijiye (`pm2 restart all`, ya Mac par `npm run dev` dobara).

Dhyan rakhiye: Google sirf `https://` wale address (ya Mac par `localhost`) accept karta hai, IP wala `http://` address nahi. Server par Google login domain aur SSL lagne ke baad hi chalega. Mac par `http://localhost:3000` se abhi test ho sakta hai.

## Baad me domain aur SSL lagana ho to

1. `deploy/nginx-ip.conf` me nip.io naam ki jagah apna domain aur `admin.` domain daaliye, nginx reload.
2. `sudo apt install certbot python3-certbot-nginx` aur `sudo certbot --nginx -d domain -d admin.domain`.
3. `.env` me sab `http://…nip.io` ko `https://domain` se badliye aur `COOKIE_SECURE=true` kijiye, phir `bash deploy/deploy.sh`.
