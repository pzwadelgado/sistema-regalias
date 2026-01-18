const { DBFFile } = require('dbffile');
const fs = require('fs').promises;
const path = require('path');

const DBF_PATH = 'O:/Pozuelo/VFP/obsgalle/';
const OUTPUT_FILE = 'db.json';

async function migrateData() {
    try {
        console.log('Iniciando migración de datos...');

        // Read ttrab.dbf (Employees)
        let ttrabDbf = await DBFFile.open(path.join(DBF_PATH, 'ttrab.dbf'));
        console.log(`ttrab.dbf tiene ${ttrabDbf.recordCount} registros.`);
        const employees = new Map();
        for await (const record of ttrabDbf) {
            // Filter out inactive employees (TRASIT !== 'A')
            if (record.TRASIT.toString().trim().toUpperCase() === 'A') {
                const id = record.TRACVE.toString().trim();
                employees.set(id, {
                    id: id,
                    nombre: record.TRANOM.toString().trim(),
                    galletas: 0,
                    cumple_pendiente: 0,
                    especial_pendiente: 0,
                    especial_nombre: ''
                });
            }
        }
        console.log(`Cargados ${employees.size} empleados activos de ttrab.dbf.`);

        // Read masaldosg.dbf (Cookie Balances) and find the latest record for each user
        let masaldosgDbf = await DBFFile.open(path.join(DBF_PATH, 'masaldosg.dbf'));
        console.log(`masaldosg.dbf tiene ${masaldosgDbf.recordCount} registros.`);
        const latestBalances = new Map();
        for await (const record of masaldosgDbf) {
            const id = record.TRACVE.toString().trim();
            if (employees.has(id)) {
                if (!latestBalances.has(id) || record.FECHAC > latestBalances.get(id).FECHAC) {
                    latestBalances.set(id, record);
                }
            }
        }

        // Update employee balances with the latest ones
        for (const [id, record] of latestBalances) {
            const employee = employees.get(id);
            employee.galletas = record.SALDO || 0;
        }
        console.log(`Saldos de galletas (último registro) cargados.`);
        
        // Log verification for user 5658
        if (latestBalances.has('5658')) {
            const latestRecord = latestBalances.get('5658');
            console.log('--- VERIFICACIÓN SALDO FINAL ID 5658 ---');
            console.log(`Último registro encontrado para 5658: FECHAC=${latestRecord.FECHAC.toISOString()}, SALDO=${latestRecord.SALDO}`);
            console.log('------------------------------------------');
        }


        // Read masaldosc.dbf (Birthday Balances)
        let masaldoscDbf = await DBFFile.open(path.join(DBF_PATH, 'masaldosc.dbf'));
        console.log(`masaldosc.dbf tiene ${masaldoscDbf.recordCount} registros.`);
        for await (const record of masaldoscDbf) {
            const id = record.TRACVE.toString().trim();
            if (employees.has(id)) {
                const employee = employees.get(id);
                employee.cumple_pendiente = record.AA_SALDO || 0;
            }
        }
        console.log(`Saldos de cumpleaños cargados.`);

        // Read MASALDOSR.dbf (Special Royalty)
        let masaldosrDbf = await DBFFile.open(path.join(DBF_PATH, 'MASALDOSR.dbf'));
        console.log(`MASALDOSR.dbf tiene ${masaldosrDbf.recordCount} registros.`);
        for await (const record of masaldosrDbf) {
            const id = record.TRACVE.toString().trim();
            if (employees.has(id)) {
                const employee = employees.get(id);
                employee.especial_pendiente = (record.AA_SALDO || 0) > 0 || (record.AA_ANTES || 0) > 0;
                employee.especial_nombre = record.LEYE ? record.LEYE.toString().trim() : '';
            }
        }
        console.log(`Regalías especiales cargadas.`);

        // Convert map to array for JSON output
        const outputData = Array.from(employees.values());

        // Write to db.json
        await fs.writeFile(OUTPUT_FILE, JSON.stringify(outputData, null, 2), 'utf8');
        console.log(`Datos migrados exitosamente a ${OUTPUT_FILE}`);

    } catch (error) {
        console.error('Error durante la migración de datos:', error);
    }
}

migrateData();
