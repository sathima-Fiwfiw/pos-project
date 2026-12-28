# POS Project

ระบบ POS แบ่งการทำงานเป็น 3 ส่วนใน Repository เดียว โดยใช้ Backend และ Database ร่วมกัน:

```text
pos-project/
├── backend/             # NestJS + Prisma + Swagger (API กลาง)
├── web/                 # React + Vite + TypeScript (ระบบหลังบ้านบน PC สำหรับตั้งค่า)
├── mobile/              # React Native + Expo + TypeScript (แอปหน้าร้านบน Tablet)
├── docker-compose.yml   # PostgreSQL ฐานข้อมูลกลางสำหรับ dev
├── .gitignore
└── README.md
```

## ข้อกำหนดเบื้องต้น (Prerequisites)

- Node.js 20+ (แนะนำ v22)
- Docker Desktop (สำหรับรัน PostgreSQL ผ่าน `docker-compose.yml` หรือจะใช้ PostgreSQL ที่ติดตั้งในเครื่องก็ได้)
- แอป **Expo Go** บน Tablet (Android / iPad) สำหรับเทสฝั่ง Mobile

---

## วิธีเริ่มต้นใช้งานและรันโปรเจกต์

### 1. เปิด Database (PostgreSQL)

```bash
docker compose up -d
```

Database จะรันที่ `localhost:5432`
- User: `pos_user`
- Password: `pos_password`
- Database: `pos_db`

---

### 2. รัน Backend (`backend/`)

```bash
cd backend
cp .env.example .env
npm install
npx prisma generate
npm run start:dev
```

- API URL: `http://localhost:3000`
- Swagger API Docs: `http://localhost:3000/api`

---

### 3. รัน Web Back-office (`web/`)

```bash
cd web
cp .env.example .env
npm install
npm run dev
```

- Web URL: `http://localhost:5173`

---

### 4. รัน Mobile POS สำหรับ Tablet (`mobile/`)

```bash
cd mobile
cp .env.example .env
npm install
npx expo start
```

> **หมายเหตุสำคัญเวลาเทสบน Tablet จริง:**
> แก้ค่า `EXPO_PUBLIC_API_URL` ในไฟล์ `mobile/.env` ให้เป็น **IP วง LAN ของเครื่องคอม** ที่รัน Backend (เช่น `http://192.168.1.100:3000`) แทน `localhost` และให้ Tablet กับคอมเชื่อมต่อ Wi-Fi วงเดียวกัน
