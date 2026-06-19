# Plateforme RH avec RabbitMQ

Architecture microservices : offre-service + candidature-service + gateway, reliés via RabbitMQ.

## Structure

```
plateforme-rh/
├── offre-service/        → Port 3001 | MongoDB: rh_offres      | RabbitMQ: Consommateur
│   ├── index.js
│   └── package.json
├── candidature-service/  → Port 3002 | MongoDB: rh_candidatures | RabbitMQ: Producteur
│   ├── index.js
│   └── package.json
└── gateway/              → Port 3000 | Point d'entrée unique client
    ├── index.js
    └── package.json
```

## Installation

### 1. Lancer RabbitMQ (Docker)
```bash
docker run -d --name rabbitmq -p 5672:5672 -p 15672:15672 rabbitmq:3-management
```
Interface de gestion : http://localhost:15672 (guest / guest)

### 2. Installer les dépendances
```bash
# offre-service
cd offre-service && npm install

# candidature-service
cd candidature-service && npm install

# gateway
cd gateway && npm install
```

## Lancement (4 terminaux)

```bash
# Terminal 1 — RabbitMQ déjà lancé via Docker

# Terminal 2
cd offre-service && node index.js

# Terminal 3
cd candidature-service && node index.js

# Terminal 4
cd gateway && node index.js
```

## Tests (via Postman ou curl)

### 1. Créer une offre
```
POST localhost:3000/offres
Body: {"titre":"Dev Node.js","description":"Poste senior","statut":"ouverte"}
```

### 2. Lister les offres (nbCandidatures: 0)
```
GET localhost:3000/offres
```

### 3. Postuler à l'offre
```
POST localhost:3000/candidatures
Body: {"idOffre":1,"nomCandidat":"Alice","email":"alice@test.com","cv":"github.com/alice"}
```

### 4. Vérifier que nbCandidatures est incrémenté par RabbitMQ
```
GET localhost:3000/offres/1
→ nbCandidatures: 1
```

### 5. Postuler 3 fois → vérifier nbCandidatures: 3
```
POST localhost:3000/candidatures (x3)
GET  localhost:3000/offres/1    → nbCandidatures: 3
```

### 6. Tester offre fermée → 400
```
PUT localhost:3000/offres/1
Body: {"titre":"Dev Node.js","description":"Poste senior","statut":"fermee","nbCandidatures":3}

POST localhost:3000/candidatures
Body: {"idOffre":1,"nomCandidat":"Bob","email":"bob@test.com","cv":"..."}
→ 400 { "message": "Offre fermee" }
```

### 7. Tester offre inexistante → 404
```
POST localhost:3000/candidatures
Body: {"idOffre":999,"nomCandidat":"Bob","email":"bob@test.com","cv":"..."}
→ 404 { "message": "Offre non trouvee" }
```

### 8. Tester résilience RabbitMQ
```
1. Arrêter offre-service (Ctrl+C dans Terminal 2)
2. POST localhost:3000/candidatures → réponse 201 immédiate
3. Relancer offre-service → il lit le message en attente automatiquement
4. GET localhost:3000/offres/1 → nbCandidatures incrémenté
```

### 9. Voir la file dans RabbitMQ
```
http://localhost:15672 → Queues → nouvelle_candidature
```

## Variables d'environnement (optionnel)

| Variable              | Défaut                  |
|-----------------------|-------------------------|
| MONGO_URL             | mongodb://127.0.0.1:27017 |
| RABBITMQ_URL          | amqp://localhost        |
| OFFRE_SERVICE_URL     | http://localhost:3001   |
| CANDIDATURE_SERVICE_URL | http://localhost:3002 |
