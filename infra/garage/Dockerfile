FROM dxflrs/garage:v2.6.0 AS garage

FROM python:3.13-alpine
COPY --from=garage /garage /garage
COPY init.py /init.py
ENTRYPOINT ["python", "/init.py"]
