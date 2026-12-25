---
tags: [adr]
status: propuesta
date: 2026-12-24
---

# ADR-021 — Almacenamiento de objetos con Garage en lugar de MinIO

Reemplaza en parte a [ADR-003](003-almacenes-de-datos.md): el servidor que guarda imágenes de cartas, avatares, sobres y modelos 3D pasa de MinIO a Garage. Lo demás de ADR-003 no cambia.

## Contexto
ADR-003 eligió MinIO como almacenamiento de objetos compatible con S3. Al sumarlo al compose en HU-03-01 (issue #21) se comprobó que la imagen oficial de Docker ya no se publica: `minio/minio` da 404 en Docker Hub, `quay.io/minio/minio` no tiene manifiestos y tampoco hay imagen de Bitnami. MinIO Community se distribuye solo como código fuente, y la única imagen oficial que queda es AIStor, un producto comercial con licencia.

Alternativas consideradas:
- **MinIO compilado por Chainguard** (`chainguard/minio`): es MinIO y está al día, pero la versión gratuita solo publica `latest`; se fija por digest y no hay versiones con nombre.
- **SeaweedFS**: Apache 2.0, maduro y con API S3; arranca sin paso de inicio.
- **RustFS**: reemplazo compatible con MinIO, Apache 2.0, más nuevo y menos probado.
- **Una carpeta en un volumen**, sin S3: alcanza para las imágenes de cartas, pero obliga a cambiar el código cuando lleguen avatares y sobres.

## Decisión
Se usa **Garage** (`dxflrs/garage`, licencia AGPL-3.0) como almacenamiento de objetos S3, con versión fija (`v2.6.0` al decidir).

- Un solo nodo en local (`replication_factor = 1`), región S3 `garage`, acceso path-style, API S3 publicada solo en `127.0.0.1`.
- Un paso de inicio en el compose asigna el nodo, importa la clave de acceso desde `.env` y crea el bucket `card-images`. Es idempotente.
- La app habla **S3 estándar** con el cliente S3 del AWS SDK v2, sin APIs propias del servidor. Las propiedades usan nombres neutros (`catalog.storage.*`).

## Consecuencias
- El código no depende de Garage: cambiar a otro servidor S3 (incluido MinIO, si vuelve a publicarse) es cambiar el compose y la configuración.
- Garage necesita más configuración que MinIO: un `garage.toml`, un secreto RPC y un paso de inicio. Todo vive en `infra/` y los secretos salen de `.env`.
- No trae consola web: los objetos se revisan con el CLI de Garage o con una herramienta S3.
- La AGPL no afecta al proyecto: Garage corre como servicio aparte, sin modificarlo ni distribuirlo dentro de PokéDuelist.
- Los tests usan la misma imagen de Garage en Testcontainers, así prueban contra el mismo servidor que el compose.
- Hay que actualizar las menciones a MinIO en `architecture.md`, `AGENTS.md`, `README.md`, `handoff.md` y el backlog.
