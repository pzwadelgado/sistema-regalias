@echo off
CHCP 65001 > nul
TITLE Sistema de Regalías Pozuelo

ECHO =================================================================
ECHO                  SISTEMA DE REGALIAS POZUELO
ECHO =================================================================
ECHO.
ECHO [1/3] Realizando la migración de datos desde los archivos .dbf...
node index.js

ECHO.
ECHO [2/3] Migración finalizada. Procediendo a reiniciar el servidor web...
ECHO.

REM Busca el proceso que está usando el puerto 3000 y lo detiene.
FOR /F "tokens=5" %%A IN ('netstat -ano ^| findstr ":3000" ^| findstr "LISTENING"') DO (
    ECHO      ---> Se encontró un proceso anterior (PID: %%A) en el puerto 3000.
    ECHO      ---> Deteniendo el proceso...
    taskkill /F /PID %%A
    ECHO.
)

ECHO [3/3] Iniciando el servidor en una nueva ventana...
ECHO.

start "Servidor de Regalías" node server.js

ECHO =================================================================
ECHO      PROCESO DE INICIO COMPLETADO
ECHO =================================================================
ECHO.
ECHO La aplicación se está ejecutando. Puedes acceder a ella desde tu navegador.
ECHO Esta ventana se cerrará en 10 segundos.

timeout /t 10 /nobreak > nul
exit
