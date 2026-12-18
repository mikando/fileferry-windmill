import smtplib
import ssl
from email.message import EmailMessage
from typing import TypedDict, Optional


class smtp(TypedDict):
    host: str
    port: int
    user: str
    password: str


def main(share: dict, mail: Optional[smtp] = None, sender: str = "", recipient: str = ""):
    if not mail and not sender and not recipient:
        return {**share, "emailSent": False}
    if not mail or not sender or not recipient:
        raise ValueError("Provide an SMTP resource, sender and recipient together.")
    msg = EmailMessage()
    msg["Subject"] = "Your sales report is ready"
    msg["From"] = sender
    msg["To"] = recipient
    msg.set_content("Download your sales report within 24 hours.\n\n" + share["downloadUrl"])
    host, port = mail["host"], int(mail["port"])
    context = ssl.create_default_context()
    try:
        client = (smtplib.SMTP_SSL(host, port, timeout=20, context=context)
                  if port == 465 else smtplib.SMTP(host, port, timeout=20))
        with client:
            if port != 465 and not (host == "mailpit" and port == 1025 and not mail.get("user")):
                client.starttls(context=context)
            if mail.get("user"):
                client.login(mail["user"], mail["password"])
            client.send_message(msg)
    except (OSError, smtplib.SMTPException):
        raise RuntimeError("Report uploaded. Check SMTP settings before retrying the email step.") from None
    return {**share, "emailSent": True}