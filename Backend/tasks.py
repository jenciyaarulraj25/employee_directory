import os
import smtplib
from email.message import EmailMessage

from celery import Celery
from dotenv import load_dotenv

load_dotenv()

celery_app = Celery("tasks", broker=os.environ["REDIS_URL"])
celery_app.conf.task_ignore_result = True
celery_app.conf.task_publish_retry = False
celery_app.conf.broker_connection_timeout = 1
celery_app.conf.broker_transport_options = {"socket_connect_timeout": 1, "socket_timeout": 5}


@celery_app.task(bind=True, max_retries=3)
def send_leave_email(self, to, name, start, end, status):
    message = EmailMessage()
    message["From"] = os.environ["MAIL_FROM"]
    message["To"] = to
    message["Subject"] = f"Your leave request was {status.lower()}"
    message.set_content(f"Hi {name},\n\nYour leave from {start} to {end} was {status}.")
    try:
        with smtplib.SMTP(os.environ["SMTP_HOST"], int(os.environ["SMTP_PORT"]), timeout=10) as server:
            server.send_message(message)
    except (OSError, smtplib.SMTPException) as error:
        raise self.retry(exc=error, countdown=10)