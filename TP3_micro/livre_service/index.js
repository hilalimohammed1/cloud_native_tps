const express = require("express");
const { MongoClient } = require("mongodb");

const app = express();
app.use(express.json());

const client = new MongoClient("mongodb://127.0.0.1:27017");

let collection;

async function start() {
    await client.connect();
    const db = client.db("bibliotheque_livres");
    collection = db.collection("livres");

    app.listen(3001, () => {
        console.log("Livre Service démarré sur le port 3001");
    });
}

function nextId(data) {
    if (data.length === 0) return 1;
    return Math.max(...data.map(x => x.id)) + 1;
}

app.get("/livres", async (req, res) => {
    res.json(await collection.find().toArray());
});

app.get("/livres/disponibles", async (req, res) => {
    res.json(await collection.find({ disponible: true }).toArray());
});

app.get("/livres/:id", async (req, res) => {
    const livre = await collection.findOne({ id: Number(req.params.id) });

    if (!livre)
        return res.status(404).json({ message: "Livre introuvable" });

    res.json(livre);
});

app.post("/livres", async (req, res) => {
    const livres = await collection.find().toArray();

    const livre = {
        id: nextId(livres),
        titre: req.body.titre,
        auteur: req.body.auteur,
        isbn: req.body.isbn,
        disponible: true
    };

    await collection.insertOne(livre);
    res.status(201).json(livre);
});

app.put("/livres/:id", async (req, res) => {
    const id = Number(req.params.id);

    const result = await collection.replaceOne(
        { id },
        { ...req.body, id }
    );

    if (!result.matchedCount)
        return res.status(404).json({ message: "Livre introuvable" });

    res.json(await collection.findOne({ id }));
});

app.patch("/livres/:id/disponibilite", async (req, res) => {
    const id = Number(req.params.id);

    const result = await collection.updateOne(
        { id },
        { $set: { disponible: req.body.disponible } }
    );

    if (!result.matchedCount)
        return res.status(404).json({ message: "Livre introuvable" });

    res.json(await collection.findOne({ id }));
});

app.delete("/livres/:id", async (req, res) => {
    const result = await collection.deleteOne({
        id: Number(req.params.id)
    });

    if (!result.deletedCount)
        return res.status(404).json({ message: "Livre introuvable" });

    res.json({ message: "Livre supprimé" });
});

start();