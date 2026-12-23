# Diseño visual

[`prototype/`](prototype/) es la referencia navegable de la dirección **Arena de batalla** ([ADR-015](../docs/decisions/015-direccion-visual-arena-de-batalla.md)). Las reglas y los tokens están en [`DESIGN.md`](../DESIGN.md).

Es HTML, CSS y JavaScript sin paso de build ni pedidos de red. Se abre con doble clic en `prototype/index.html` o con cualquier servidor estático, por ejemplo:

```sh
docker run --rm -p 8088:80 -v "${PWD}/design/prototype:/usr/share/nginx/html:ro" nginx:alpine
```

Todos los datos son de demostración. No es el código del frontend.
