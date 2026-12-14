"""Начальные данные. Запуск: python -m app.seed

Повторный запуск безопасен: уже существующие записи не дублируются и не меняются.
"""
import re

from sqlalchemy import func, select

from app.db import SessionLocal
from app.models import Equipment, User, UserRole

# Пароль намеренно не задан: хэширует тот, кто делает вход.
NO_PASSWORD = "!"

USERS = [
    ("Coordinator", "coordinator@campus.test", UserRole.COORDINATOR),
    ("Ayana", "250107104@sdu.edu.kz", UserRole.STUDENT),
]

# (префикс кода, название, категория, количество единиц, описание)
CATALOGUE = [
    ("CAM-CN250", "Canon EOS 250D", "Cameras", 3,
     "24.1 MP DSLR camera with 4K video and a vari-angle screen. "
     "Includes: 18-55 mm lens, battery, charger, bag."),
    ("CAM-SNZV", "Sony ZV-E10", "Cameras", 2,
     "24.2 MP mirrorless camera for video and vlogging, 4K recording. "
     "Includes: 16-50 mm lens, battery, USB-C cable, windscreen."),
    ("CAM-GP12", "GoPro HERO12 Black", "Cameras", 2,
     "Action camera with up to 5.3K video, waterproof to 10 m. "
     "Includes: battery, mount, USB-C cable."),
    ("LNS-CN50", "Canon EF 50mm f/1.8 STM", "Lenses", 2,
     "Fast EF-mount portrait lens. Fits the Canon EOS 250D."),
    ("PRJ-EPX49", "Epson EB-X49", "Projectors", 3,
     "XGA projector, 3600 lumens, HDMI and VGA inputs. "
     "Includes: power cable, HDMI cable, remote, bag."),
    ("SCR-100", "Portable Screen 100-inch", "Projectors", 2,
     "Tripod floor screen, 4:3 format. Folds into a carry case."),
    ("LAP-MBA", "MacBook Air 13 M2", "Laptops", 3,
     "8 GB memory, 256 GB SSD, macOS. Includes: charger, cable, sleeve."),
    ("LAP-TPE14", "Lenovo ThinkPad E14", "Laptops", 3,
     "Intel Core i5, 16 GB memory, 512 GB SSD, Windows 11. Includes: charger."),
    ("TAB-IPAD10", "iPad 10th Generation", "Tablets", 2,
     "10.9-inch screen, 64 GB, Wi-Fi. Includes: USB-C cable, adapter, case."),
    ("TAB-WAC", "Wacom Intuos M", "Tablets", 2,
     "Graphics tablet for drawing and design. Includes: pen, USB cable."),
    ("MIC-RDWG", "Rode Wireless GO II", "Audio", 2,
     "Wireless lavalier system with two transmitters and one receiver. "
     "Includes: cables, windscreens, pouch."),
    ("MIC-SM58", "Shure SM58", "Audio", 4,
     "Dynamic vocal microphone with XLR connector. Includes: clip, pouch."),
    ("REC-ZH1", "Zoom H1n", "Audio", 2,
     "Handheld recorder for interviews and audio capture, records to microSD. "
     "Powered by AAA batteries."),
    ("SPK-JBL310", "JBL PartyBox 310", "Audio", 2,
     "Portable event speaker with Bluetooth and microphone inputs. "
     "Includes: power cable."),
    ("TRP-MF", "Manfrotto Compact Action Tripod", "Tripods and Lighting", 3,
     "Light tripod for cameras up to 1.5 kg, height up to 155 cm. "
     "Includes: quick release plate, case."),
    ("LGT-GD60", "Godox SL60W", "Tripods and Lighting", 2,
     "60 W studio LED light, 5600K. Includes: reflector, power cable, remote."),
    ("ACC-EXT10", "Extension Cord 10 m", "Accessories", 4,
     "Cable reel with 4 sockets and overheat protection."),
    ("ACC-HDMI5", "HDMI Cable 5 m", "Accessories", 4,
     "HDMI 2.0 cable for connecting a laptop to a projector or TV."),
]


def image_path(name: str) -> str:
    """'Canon EOS 250D' -> '/images/canon-eos-250d.jpg'"""
    return f"/images/{re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')}.jpg"


def equipment_units():
    """Одна запись = одна физическая единица со своим инвентарным номером."""
    for prefix, name, category, count, description in CATALOGUE:
        for number in range(1, count + 1):
            yield Equipment(
                inventory_code=f"{prefix}-{number:02d}",
                name=name,
                category=category,
                description=description,
                image_url=image_path(name),
            )


def seed() -> None:
    with SessionLocal.begin() as session:
        emails = set(session.scalars(select(func.lower(User.email))))
        session.add_all(
            User(full_name=n, email=e, role=r, password_hash=NO_PASSWORD)
            for n, e, r in USERS
            if e.lower() not in emails
        )
        codes = set(session.scalars(select(Equipment.inventory_code)))
        session.add_all(
            item for item in equipment_units() if item.inventory_code not in codes
        )


if __name__ == "__main__":
    seed()
    print("Done: data added")
