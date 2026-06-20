# 🚗 Smart Parking System (IoT)

> An end-to-end IoT parking management system built with ESP32, MQTT, Node.js, and real-time WebSockets.
> Developed as an interdisciplinary academic project at Faculdade UCL, this system integrates custom hardware and software to monitor parking spot occupancy in real-time, providing an interactive dashboard for management and data analysis.

---

## 🏗️ Architecture & Technologies

The project follows an **Event-Driven Architecture (EDA)** and is divided into three main layers: Microcontroller Firmware, Messaging Broker, and Web Application.

| Layer | Technology | Description |
| :--- | :--- | :--- |
| **IoT / Firmware** | ESP32, C++, PlatformIO | Reads LDR sensors and transmits spot status via Wi-Fi. |
| **Messaging** | MQTT (Mosquitto) | Low-latency broker handling hardware-to-server communication. |
| **Backend** | Node.js, Express, Socket.IO | REST API and WebSocket server for real-time state updates. |
| **Database** | PostgreSQL, Prisma ORM | Relational database for logging events and historical data. |
| **Frontend** | HTML5, CSS3, JavaScript | Client-side interface, interactive map, and admin dashboard. |
| **Infrastructure** | Docker, Docker Compose | Containerized environment for the database and MQTT broker. |

---

## 🚀 Features

- **Real-Time Monitoring:** Live updates of parking spot availability using Socket.IO.
- **IoT Integration:** Reliable hardware-to-server data transmission using the MQTT protocol.
- **Admin Dashboard:** Secure login system to access managerial insights and charts.
- **Data Export:** Automated generation of Excel (`.xlsx`) reports with historical occupancy data.
- **Containerized Environment:** Fully isolated infrastructure using Docker for easy local deployment.
- **Hardware Simulation:** Built-in `simulator.js` script to test the backend flow without needing the physical ESP32 board.

---

## 📂 Project Structure

```text
PI_3_SENSORES/
├── backend/           # Node.js API, Socket.IO server, and Prisma configurations
├── frontend/          # Interactive web map, admin dashboard, and static assets
├── firmware/          # C++ source code for the ESP32 microcontroller (PlatformIO)
├── docs/              # Technical documentation, diagrams, and project logs
├── docker-compose.yml # Docker configuration for PostgreSQL and Mosquitto
└── README.md          # Project overview and setup instructions
```

---

## ⚙️ Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- [Docker](https://www.docker.com/) & Docker Compose
- [Git](https://git-scm.com/)

### 1. Clone the Repository

```bash
git clone https://github.com/annaacs/PI_3_SENSORES.git
cd PI_3_SENSORES
```

### 2. Start the Infrastructure (Database & MQTT)

Spin up the PostgreSQL and Mosquitto broker containers:

```bash
docker-compose up -d
```

### 3. Backend Setup

```bash
cd backend
npm install
cp .env.example .env        # Update the .env file with your database credentials
npx prisma db push
npm run dev
```

The API and Socket.IO server will be running at `http://localhost:3000`.

### 4. Testing without Hardware (Simulation)

If you don't have the ESP32 board connected, you can simulate sensor data:

```bash
# Inside the backend folder, open a new terminal tab:
node simulator.js
```

Open `frontend/mapa.html` in your browser to see the real-time updates.

---

## 👥 Team

Project developed by students at Faculdade UCL:

- **Anna Carolina Stinguel Bromochenkel**
- **Arthur Ávila Sobreira Sanches**
- **Gustavo Rodrigues Soprani**
- **Magno Leopoldo**
- **Thiago Santos Tavares**