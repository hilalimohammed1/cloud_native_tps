const express = require("express");
const axios = require("axios");
const { MongoClient } = require("mongodb");

const app = express();
app.use(express.json());

const client = new MongoClient("mongodb://127.0.0.1:27017");

const LIVRE_SERVICE = "http://localhost:3001";
const MEMBRE_SERVICE = "http://localhost:3002";

let collection;

async function start() {
    await client.connect();

    const db = client.db("bibliotheque_emprunts");
    collection = db.collection("emprunts");

    app.listen(3003, () => {
        console.log("Emprunt Service démarré sur le port 3003");
    });
}

function nextId(data) {
    if (data.length === 0) return 1;
    return Math.max(...data.map(x => x.id)) + 1;
}

app.get("/emprunts", async (req, res) => {
    res.json(await collection.find().toArray());
});

app.get("/emprunts/en-cours", async (req, res) => {
    res.json(await collection.find({
        retourne: false
    }).toArray());
});

app.get("/emprunts/membre/:idMembre", async (req, res) => {
    res.json(
        await collection.find({
            idMembre: Number(req.params.idMembre)
        }).toArray()
    );
});

app.post("/emprunts", async (req, res) => {

    const { idMembre, idLivre } = req.body;

    try {

        const membre = (
            await axios.get(
                `${MEMBRE_SERVICE}/membres/${idMembre}`
            )
        ).data;

        if (!membre.actif)
            return res.status(400).json({
                message: "Membre inactif"
            });

        const livre = (
            await axios.get(
                `${LIVRE_SERVICE}/livres/${idLivre}`
            )
        ).data;

        if (!livre.disponible)
            return res.status(400).json({
                message: "Livre non disponible"
            });

        const emprunts = await collection.find().toArray();

        const emprunt = {
            id: nextId(emprunts),
            idMembre,
            idLivre,
            nomMembre: membre.nom,
            titreLivre: livre.titre,
            dateEmprunt: new Date().toISOString(),
            dateRetour: null,
            retourne: false
        };

        await collection.insertOne(emprunt);

        await axios.patch(
            `${LIVRE_SERVICE}/livres/${idLivre}/disponibilite`,
            { disponible: false }
        );

        res.status(201).json(emprunt);

    } catch {
        res.status(404).json({
            message: "Membre ou livre introuvable"
        });
    }
});

app.patch("/emprunts/:id/retour", async (req, res) => {

    const id = Number(req.params.id);

    const emprunt = await collection.findOne({ id });

    if (!emprunt)
        return res.status(404).json({
            message: "Emprunt introuvable"
        });

    if (emprunt.retourne)
        return res.status(400).json({
            message: "Livre déjà retourné"
        });

    await collection.updateOne(
        { id },
        {
            $set: {
                retourne: true,
                dateRetour: new Date().toISOString()
            }
        }
    );

    await axios.patch(
        `${LIVRE_SERVICE}/livres/${emprunt.idLivre}/disponibilite`,
        { disponible: true }
    );

    res.json(await collection.findOne({ id }));
});

app.delete("/emprunts/:id", async (req, res) => {

    const result = await collection.deleteOne({
        id: Number(req.params.id)
    });

    if (!result.deletedCount)
        return res.status(404).json({
            message: "Emprunt introuvable"
        });

    res.json({
        message: "Emprunt supprimé"
    });
});

start();