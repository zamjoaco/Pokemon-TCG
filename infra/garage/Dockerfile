FROM dxflrs/garage:v2.6.0 AS garage

FROM python:3.13.18-alpine3.25
COPY --from=garage /garage /garage
ENTRYPOINT ["python", "/opt/garage-init/init.py"]
