@echo off
echo "Cerrando cualquier proceso existente en el puerto 3000..."
FOR /F "tokens=5" %%P IN ('netstat -a -n -o ^| findstr ":3000"') DO (
    IF "%%P" NEQ "0" (
        taskkill /F /PID %%P
    )
)

echo "Ejecutando migracion de datos (node index.js)..."
node index.js

echo "Iniciando el nuevo servidor (node server.js)..."
start "Sistema Regalias" node server.js

echo.
echo "Proceso completado."
echo "El sistema se esta ejecutando en una nueva ventana."
echo "Puedes cerrar esta ventana."
pause