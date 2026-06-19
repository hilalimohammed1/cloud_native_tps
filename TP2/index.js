console.log('hello')
//mpm init -y
//npm install express
//node index.js

const {MongoClient}= require('mongodb')

const express = require('express')

const app = express()
app.use(express.json())

const client = new MongoClient(process.env.MONGO_URL || 'mongodb://localhost:27017')
let equipesCollection
let joueursCollection

async function connecterMongo() {
    await client.connect()
    const db = client.db('202')
    equipesCollection = db.collection('equipes')
    joueursCollection = db.collection('joueurs')
    console.log('connecte a mongodb')
}
connecterMongo()

app.get('/joueurs', async (req, res) => {
    const joueurs = await joueursCollection.find().toArray()
    res.json(joueurs)
})

app.post('/joueurs', async (req, res) => {
    const joueurs = await joueursCollection.find().toArray()
    const ids = joueurs.map(j => j.id)
    const nouveauId = Math.max(...ids) + 1
    const nouveauJoueur = {
        id: nouveauId,
        idEquipe: req.body.idEquipe,
        nom: req.body.nom,
        numero: req.body.numero,
        poste: req.body.poste
    }
    await joueursCollection.insertOne(nouveauJoueur)
    res.json(nouveauJoueur)
})

// modifier un joueur
app.put('/joueurs/:id', async (req, res) => {
    const id = parseInt(req.params.id)
    await joueursCollection.replaceOne(
        { id: id },
        {
            id: id,
            idEquipe: req.body.idEquipe,
            nom: req.body.nom,
            numero: req.body.numero,
            poste: req.body.poste
        }
    )
    const joueur = await joueursCollection.findOne({ id: id })
    res.json(joueur)
})

// supprimer un joueur
app.delete('/joueurs/:id', async (req, res) => {
    const id = parseInt(req.params.id)
    await joueursCollection.deleteOne({ id: id })
    const joueurs = await joueursCollection.find().toArray()
    res.json(joueurs)
})

// ajouter une equipe (id genere automatiquement)
app.post('/equipes', async (req, res) => {
    const equipes = await equipesCollection.find().toArray()
    const ids = equipes.map(e => e.id)
    const nouveauId = Math.max(...ids) + 1
    const nouvelleEquipe = {
        id: nouveauId,
        nom: req.body.nom,
        pays: req.body.pays
    }
    await equipesCollection.insertOne(nouvelleEquipe)
    res.json(nouvelleEquipe)
})

// modifier une equipe
app.put('/equipes/:id', async (req, res) => {
    const id = parseInt(req.params.id)
    await equipesCollection.replaceOne(
        { id: id },
        { id: id, nom: req.body.nom, pays: req.body.pays }
    )
    const equipe = await equipesCollection.findOne({ id: id })
    res.json(equipe)
})

// supprimer une equipe
app.delete('/equipes/:id', async (req, res) => {
    const id = parseInt(req.params.id)
    await equipesCollection.deleteOne({ id: id })
    const equipes = await equipesCollection.find().toArray()
    res.json(equipes)
})

// afficher les joueurs d'une equipe via son id
app.get('/equipes/:id/joueurs', async (req, res) => {
    const id = parseInt(req.params.id)
    const joueurs = await joueursCollection.find().toArray()
    const resultat = []
    for (let i = 0; i < joueurs.length; i++) {
        if (joueurs[i].idEquipe === id) {
            resultat.push(joueurs[i])
        }
    }
    res.json(resultat)
})

// afficher l'equipe d'un joueur via son id
app.get('/joueurs/:id/equipe', async (req, res) => {
    const id = parseInt(req.params.id)
    const joueurs = await joueursCollection.find().toArray()
    const equipes = await equipesCollection.find().toArray()
    let joueur = null
    for (let i = 0; i < joueurs.length; i++) {
        if (joueurs[i].id === id) {
            joueur = joueurs[i]
        }
    }
    let equipe = null
    for (let i = 0; i < equipes.length; i++) {
        if (equipes[i].id === joueur.idEquipe) {
            equipe = equipes[i]
        }
    }
    res.json(equipe)
})

// chercher un joueur par son nom
app.get('/joueurs/recherche/:nom', async (req, res) => {
    const nom = req.params.nom
    const joueurs = await joueursCollection.find().toArray()
    const resultat = []
    for (let i = 0; i < joueurs.length; i++) {
        if (joueurs[i].nom === nom) {
            resultat.push(joueurs[i])
        }
    }
    res.json(resultat)
})

app.listen(2002, () => (
    console.log("serveur lancee sur le port 2002 ..")
))