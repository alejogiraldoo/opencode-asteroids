---
description: Crea un worktree git en .worktrees/<nombre>
---
Ejecuta exactamente un comando de shell y nada más (no cambies de directorio,
no borres worktrees existentes, no hagas commit ni push):

git worktree add ".worktrees/<nombre>"

Donde <nombre> se calcula así a partir del argumento "$ARGUMENTS":
- Recorta espacios al inicio y al final.
- Reemplaza cualquier secuencia de espacios por un único guion "-".
- Mantén el resto del texto tal cual.
- Si los argumentos son muy largos, simplifícalos a un nombre significativo.

Si el argumento está vacío, no ejecutes nada: responde que falta el nombre.
