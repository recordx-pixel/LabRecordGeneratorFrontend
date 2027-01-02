const mongoose = require("mongoose");

const ensureStudentRegisterNumberIndex = async () => {
    try {
        const collection = mongoose.connection.db.collection("students");
        const indexes = await collection.indexes();
        const regIndex = indexes.find((idx) => idx.name === "registerNumber_1");

        const hasPartialFilter = Boolean(
            regIndex?.partialFilterExpression?.registerNumber
        );

        if (regIndex && !hasPartialFilter) {
            await collection.dropIndex("registerNumber_1");
            console.log(
                "Dropped legacy registerNumber_1 index (migrating to partial unique index)"
            );
        }

        if (!regIndex || !hasPartialFilter) {
            await collection.updateMany(
                { $or: [{ registerNumber: null }, { registerNumber: "" }] },
                { $unset: { registerNumber: 1 } }
            );
            await collection.createIndex(
                { registerNumber: 1 },
                {
                    unique: true,
                    name: "registerNumber_1",
                    partialFilterExpression: {
                        registerNumber: { $type: "string", $gt: "" }
                    }
                }
            );
            console.log("Ensured partial unique registerNumber_1 index");
        }
    } catch (error) {
        if (error.code === 26 || /ns not found/i.test(error.message)) {
            return;
        }
        console.error(
            "Failed to verify registerNumber_1 index:",
            error.message
        );
    }
};

const connectDatabase = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI);

        console.log("MongoDB connected successfully");
        await ensureStudentRegisterNumberIndex();
    } catch (error) {
        console.error("MongoDB connection failed:");
        console.error(error.message);

        process.exit(1);
    }
};

module.exports = connectDatabase;