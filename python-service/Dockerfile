FROM python:3.11-slim
WORKDIR /app
COPY python-service/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt
COPY python-service ./python-service
ENV PYTHONUNBUFFERED=1
EXPOSE 8000
CMD ["uvicorn", "python-service.main:app", "--host", "0.0.0.0", "--port", "8000"]
