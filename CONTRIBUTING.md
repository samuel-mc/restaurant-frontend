# Flujo de trabajo con Git

`main` es producción y `develop` es integración. Todo cambio entra por pull request.

## Ramas

| Rama | Sale de | PR hacia | Merge |
|---|---|---|---|
| `feat/*`, `fix/*`, `chore/*`, `refactor/*`, `docs/*`, `test/*`, `ci/*`, `perf/*` | `develop` | `develop` | Squash |
| `develop` (release) | – | `main` | Merge commit |
| `hotfix/*` | `main` | `main` | Merge commit |
| `main` (después de un hotfix) | – | `develop` | Merge commit |

- Nombres en minúsculas y con guiones: `feat/carrito-compras`.
- Nunca uses squash entre `main` y `develop`: provoca conflictos repetidos.
- `release/*` es opcional, solo si una versión necesita varios días de pruebas.
  Sale de `develop`, va a `main` y sus arreglos regresan a `develop`.

El título del PR y los commits usan `tipo: descripción`, por ejemplo
`fix: corrige el total del carrito`. Un release se titula `Release vX.Y.Z`.
El CI valida la rama de origen, el destino y el título.

## Configuración inicial

Una vez por copia del repositorio:

```bash
git config pull.ff only
git config fetch.prune true
git config rerere.enabled true
```

## Una tarea

```bash
git switch develop && git pull
git switch -c feat/carrito-compras
# ...cambios y commits...
git push -u origin feat/carrito-compras
gh pr create --base develop
```

Antes de subir, corre lo mismo que el CI:

```bash
npm run type-check && npm run lint && npm test && npm run build
```

Si `develop` avanzó y solo tú usas la rama:

```bash
git fetch origin && git rebase origin/develop
git push --force-with-lease
```

## Un release

```bash
gh pr create --base main --head develop --title "Release v1.2.0"
```

Después del merge, etiqueta la versión:

```bash
git switch main && git pull
git tag -a v1.2.0 -m "Release v1.2.0"
git push origin v1.2.0
```

Versionado: parche para correcciones, menor para funcionalidades y mayor para
cambios incompatibles.

## Un hotfix

```bash
git switch main && git pull
git switch -c hotfix/error-checkout
# ...corrección y commit...
git push -u origin hotfix/error-checkout
gh pr create --base main --title "fix: corrige error en checkout"
```

Después del merge, etiqueta el parche y lleva el arreglo a `develop`:

```bash
gh pr create --base develop --head main --title "chore: sincroniza main en develop"
```
