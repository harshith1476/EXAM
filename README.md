# Timed MCQ Assessment Platform

A production-ready timed MCQ assessment platform with separate **Student** (`/student`) and **Admin** (`/admin`) React applications backed by a Node.js + Express + TypeScript API (`/server`) and MongoDB Atlas.

## Prerequisites
- **Node.js** v20+ and **npm**
- A **MongoDB Atlas** cluster (or MongoDB connection string)

## 1. Environment Setup
1. Copy `server/.env.example` to `server/.env`:
   ```bash
   cp server/.env.example server/.env
   ```
2. Fill in your values in `server/.env`:
   - `MONGODB_URI`: Your MongoDB Atlas connection string
   - `JWT_SECRET`: A long random secret (at least 16 characters)
   - `ADMIN_EMAIL`: Initial admin login email
   - `ADMIN_PASSWORD`: Initial admin password (at least 8 characters)
   - `PORT`: Backend port (default `5000`)
   - `STUDENT_ORIGIN`: Student app URL (default `http://localhost:5173`)
   - `ADMIN_ORIGIN`: Admin app URL (default `http://localhost:5174`)

## 2. Install Dependencies
Run `npm install` in each directory:
```bash
cd server && npm install
cd ../student && npm install
cd ../admin && npm install
```

## 3. Seed Admin Account
From `/server`, run:
```bash
npm run seed
```
This creates (or updates) the admin user from `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `server/.env` and initializes the default exam configuration.

## 4. Run Locally (Development)
Start each service in its own terminal:

- **Backend (`/server`)** — runs on `http://localhost:5000`:
  ```bash
  cd server
  npm run dev
  ```
- **Student App (`/student`)** — runs on `http://localhost:5173`:
  ```bash
  cd student
  npm run dev
  ```
- **Admin App (`/admin`)** — runs on `http://localhost:5174`:
  ```bash
  cd admin
  npm run dev
  ```

## 5. Build for Production
```bash
cd server && npm run build
cd ../student && npm run build
cd ../admin && npm run build
```
