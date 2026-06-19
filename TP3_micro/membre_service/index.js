const express = require("express");
const { MongoClient } = require("mongodb");

const app = express();
app.use(express.json());

const client = new MongoClient("mongodb://127.0.0.1:27017");

let collection;

async function start() {
    await client.connect();

    const db = client.db("bibliotheque_membres");
    collection = db.collection("membres");

    app.listen(3002, () => {
        console.log("Membre Service démarré sur le port 3002");
    });
}

function nextId(data) {
    if (data.length === 0) return 1;
    return Math.max(...data.map(x => x.id)) + 1;
}

app.get("/membres", async (req, res) => {
    res.json(await collection.find().toArray());
});

app.get("/membres/:id", async (req, res) => {
    const membre = await collection.findOne({
        id: Number(req.params.id)
    });

    if (!membre)
        return res.status(404).json({ message: "Membre introuvable" });

    res.json(membre);
});

app.post("/membres", async (req, res) => {
    const emailExiste = await collection.findOne({
        email: req.body.email
    });

    if (emailExiste)
        return res.status(400).json({
            message: "Email déjà utilisé"
        });

    const membres = await collection.find().toArray();

    const membre = {
        id: nextId(membres),
        nom: req.body.nom,
        email: req.body.email,
        actif: true
    };

    await collection.insertOne(membre);

    res.status(201).json(membre);
});

app.put("/membres/:id", async (req, res) => {
    const id = Number(req.params.id);

    const result = await collection.replaceOne(
        { id },
        { ...req.body, id }
    );

    if (!result.matchedCount)
        return res.status(404).json({ message: "Membre introuvable" });

    res.json(await collection.findOne({ id }));
});

app.patch("/membres/:id/statut", async (req, res) => {
    const id = Number(req.params.id);

    const result = await collection.updateOne(
        { id },
        { $set: { actif: req.body.actif } }
    );

    if (!result.matchedCount)
        return res.status(404).json({ message: "Membre introuvable" });

    res.json(await collection.findOne({ id }));
});

app.delete("/membres/:id", async (req, res) => {
    const result = await collection.deleteOne({
        id: Number(req.params.id)
    });

    if (!result.deletedCount)
        return res.status(404).json({ message: "Membre introuvable" });

    res.json({ message: "Membre supprimé" });
});

start();