const express = require('express');
const amqp = require('amqplib');
const { MongoClient } = require('mongodb');

const app = express();
app.use(express.json());

const MONGO_URL = process.env.MONGO_URL || 'mongodb://127.0.0.1:27017';
const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://localhost';

const client = new MongoClient(MONGO_URL);
let db;

// ─── CONSOMMATEUR RABBITMQ ────────────────────────────────────────────────────

async function ecouterRabbitMQ() {
  try {
    // Etablir la connexion physique avec RabbitMQ
    const connection = await amqp.connect(RABBITMQ_URL);

    // Ouvrir un canal de communication (connexion virtuelle legere)
    const channel = await connection.createChannel();

    // Creer la file si elle n'existe pas (durable = survit au redemarrage)
    await channel.assertQueue('nouvelle_candidature', { durable: true });

    // Traiter un seul message a la fois (evite la surcharge)
    channel.prefetch(1);

    console.log('offre-service ecoute la file nouvelle_candidature...');

    // S'abonner a la file — le callback est appele a chaque nouveau message
    channel.consume('nouvelle_candidature', async (msg) => {
      if (!msg) return;

      // msg.content est un Buffer — conversion en objet JS
      const data = JSON.parse(msg.content.toString());
      console.log('[RABBITMQ] 📨 Message recu :', data);

      try {
        // Incrementer nbCandidatures de l'offre concernee
        await db.collection('offres').updateOne(
          { id: data.idOffre },
          { $inc: { nbCandidatures: 1 } }
        );

        console.log(`Offre ${data.idOffre} : nbCandidatures incremente`);

        // Confirmer a RabbitMQ que le message est traite → supprime de la file
        channel.ack(msg);

      } catch (err) {
        console.error(' Erreur traitement message :', err.message);

        // Rejeter le message et le remettre en file pour reessayer
        channel.nack(msg, false, true);
      }
    });

  } catch (err) {
    // RabbitMQ pas encore pret — retry automatique toutes les 5 secondes
    console.log('RabbitMQ pas pret, retry dans 5s...');
    setTimeout(ecouterRabbitMQ, 5000);
  }
}

// ─── ROUTES CRUD OFFRES ───────────────────────────────────────────────────────

async function demarrer() {
  await client.connect();
  db = client.db('rh_offres');
  console.log('offre-service connecte a MongoDB');

  await ecouterRabbitMQ();

  // GET toutes les offres
  app.get('/offres', async (req, res) => {
    try {
      const offres = await db.collection('offres').find({}).toArray();
      res.status(200).json(offres);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  });

  // GET une offre par id
  app.get('/offres/:id', async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const offre = await db.collection('offres').findOne({ id });
      if (!offre) return res.status(404).json({ message: 'Offre non trouvee' });
      res.status(200).json(offre);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  });

  // POST creer une offre
  app.post('/offres', async (req, res) => {
    try {
      const tous = await db.collection('offres').find({}).toArray();
      const offre = {
        id: tous.length > 0 ? Math.max(...tous.map(o => o.id)) + 1 : 1,
        titre: req.body.titre,
        description: req.body.description,
        statut: req.body.statut || 'ouverte',
        nbCandidatures: 0
      };
      await db.collection('offres').insertOne(offre);
      res.status(201).json(offre);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  });

  // PUT modifier une offre
  app.put('/offres/:id', async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const result = await db.collection('offres').replaceOne(
        { id },
        { id, ...req.body }
      );
      if (result.matchedCount === 0)
        return res.status(404).json({ message: 'Offre non trouvee' });
      res.status(200).json({ id, ...req.body });
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  });

  // DELETE supprimer une offre
  app.delete('/offres/:id', async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const result = await db.collection('offres').deleteOne({ id });
      if (result.deletedCount === 0)
        return res.status(404).json({ message: 'Offre non trouvee' });
      res.status(200).json({ message: `Offre ${id} supprimee` });
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  });

  app.listen(3001, () =>
    console.log('offre-service demarre sur le port 3001')
  );
}

demarrer();
