const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');
const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static('public'));
app.use('/assets', express.static(path.join(__dirname, 'public/assets')));

const leerDB = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'db.json'), 'utf8'));

app.get('/api/empleado/:id', (req, res) => {
    const { id } = req.params;
    const empleados = leerDB();
    const empleado = empleados.find(e => String(e.id).trim() === id.trim());
    if (empleado) {
        res.json(empleado);
    } else {
        res.status(404).json({ error: 'Empleado no encontrado' });
    }
});

app.get('/api/empleados', (req, res) => res.json(leerDB()));

app.post('/api/entregar-multiple', (req, res) => {
    const { id, items } = req.body;
    try {
        let empleados = leerDB();
        const index = empleados.findIndex(e => String(e.id).trim() === String(id).trim());

        if (index !== -1) {
            // Calculamos galletas a descontar
            const galletasADescontar = items
                .filter(i => i.tipo === 'galleta')
                .reduce((t, p) => t + parseInt(p.cantidad), 0);
            
            // Actualizamos saldo y estado de regalo especial
            empleados[index].galletas -= galletasADescontar;
            
            if (items.some(i => i.tipo === 'especial')) {
                empleados[index].especial_pendiente = false; // Marcamos el especial como usado
            }

            fs.writeFileSync(path.join(__dirname, 'db.json'), JSON.stringify(empleados, null, 2));
            
            // Log de auditoría en formato JSON
            const logEntry = {
                fecha: new Date().toISOString(),
                id: id,
                nombre: empleados[index].nombre,
                items: items
            };
            fs.appendFileSync(path.join(__dirname, 'entregas.log'), JSON.stringify(logEntry) + '\n');
            
            res.json({ success: true });
        } else {
            res.status(404).json({ error: "ID no encontrado" });
        }
    } catch (e) {
        res.status(500).json({ error: "Error interno del servidor" });
    }
});

app.get('/api/historial', (req, res) => {
    try {
        const logData = fs.readFileSync(path.join(__dirname, 'entregas.log'), 'utf8');
        const lines = logData.split('\n');
        const historial = lines
            .map(line => {
                if (line.trim() === '') return null;
                try {
                    return JSON.parse(line);
                } catch (e) {
                    console.warn('Línea de log en formato antiguo ignorada:', line);
                    return null;
                }
            })
            .filter(entry => entry !== null);
        
        res.json(historial.reverse());
    } catch (error) {
        if (error.code === 'ENOENT') {
            return res.json([]);
        }
        res.status(500).json({ error: "Error interno del servidor al leer el historial" });
    }
});

app.delete('/api/historial', (req, res) => {
    const logFilePath = path.join(__dirname, 'entregas.log');
    if (fs.existsSync(logFilePath)) {
        fs.unlinkSync(logFilePath);
        res.json({ success: true, message: 'Historial borrado con éxito.' });
    } else {
        res.status(404).json({ error: "No se encontró el archivo de historial." });
    }
});


app.listen(3000, () => console.log("🚀 Servidor en puerto 3000"));