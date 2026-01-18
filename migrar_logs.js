const fs = require('fs');
const path = require('path');

const logFilePath = path.join(__dirname, 'entregas.log');
const dbFilePath = path.join(__dirname, 'db.json');

console.log('Iniciando migración de logs...');

try {
    const logData = fs.readFileSync(logFilePath, 'utf8');
    const empleados = JSON.parse(fs.readFileSync(dbFilePath, 'utf8'));
    const empleadosMap = new Map(empleados.map(e => [String(e.id).trim(), e.nombre]));

    const lines = logData.split('\n').filter(line => line.trim() !== '');
    const newLogEntries = [];

    lines.forEach((line, index) => {
        try {
            // Si la línea ya es un JSON válido, la conservamos
            JSON.parse(line);
            newLogEntries.push(line);
            return;
        } catch (e) {
            // Si no es JSON, intentamos convertir el formato antiguo
            const regexWithName = /.*\[(.*?)].*ID: (\d+) \| Nombre: (.*?) \| Entregado: (.*)/;
            const regexWithoutName = /.*\[(.*?)].*ID: (\d+) \| (.*)/;

            let match = line.match(regexWithName);
            let logEntry = null;

            const parseItems = (itemsStr) => {
                if (!itemsStr) return [];
                return itemsStr.split(', ').map(item => {
                    const parts = item.trim().match(/(.*) \(?x(\d+)\)?/);
                    if (parts && parts.length === 3) {
                        return { nombre: parts[1].trim(), cantidad: parseInt(parts[2], 10) };
                    }
                    // Maneja casos donde no hay cantidad, como "Bolsa de Producto"
                    if (item.includes('Bolsa de Producto') || item.includes('Entradas al Cine')) {
                        return { nombre: item.trim(), cantidad: 1 };
                    }
                    return { nombre: item.trim(), cantidad: 1 }; // Asumir 1 si no hay cantidad
                });
            };
            
            // Función para parsear la fecha que es compleja por el formato local
            const parseDate = (dateStr) => {
                // Elimina caracteres problemáticos y normaliza AM/PM
                const cleanDateStr = dateStr.replace('a. m.', 'AM').replace('p. m.', 'PM').replace('.', '');
                // Divide en fecha y hora. Asume formato DD/MM/YYYY
                const [datePart, timePart] = cleanDateStr.split(', ');
                const [day, month, year] = datePart.split('/');
                // Reordena a MM/DD/YYYY para que el constructor de Date lo entienda mejor
                const reorderedDateStr = `${month}/${day}/${year} ${timePart}`;
                return new Date(reorderedDateStr);
            }

            if (match) {
                const [_, fechaStr, id, nombre, itemsStr] = match;
                logEntry = {
                    fecha: parseDate(fechaStr).toISOString(),
                    id,
                    nombre,
                    items: parseItems(itemsStr)
                };
            } else {
                match = line.match(regexWithoutName);
                if (match) {
                    const [_, fechaStr, id, itemsStr] = match;
                    const nombre = empleadosMap.get(String(id).trim()) || 'Nombre no encontrado';
                     logEntry = {
                        fecha: parseDate(fechaStr).toISOString(),
                        id,
                        nombre,
                        items: parseItems(itemsStr)
                    };
                }
            }
            
            if (logEntry) {
                newLogEntries.push(JSON.stringify(logEntry));
            } else {
                console.warn(`[Línea ${index + 1}] No se pudo migrar, se descartará: ${line}`);
            }
        }
    });

    // Se crea una copia de seguridad del archivo de logs original
    fs.copyFileSync(logFilePath, path.join(__dirname, 'entregas.log.backup'));
    console.log('Se ha creado una copia de seguridad: entregas.log.backup');

    // Se escribe el nuevo archivo de logs con el formato JSON
    fs.writeFileSync(logFilePath, newLogEntries.join('\n') + '\n');
    console.log('¡Migración completada! El archivo entregas.log ha sido actualizado al formato JSON.');

} catch (error) {
    if (error.code === 'ENOENT') {
        console.log('No se encontró el archivo entregas.log, no se necesita migración.');
    } else {
        console.error('Ocurrió un error durante la migración:', error);
    }
}
