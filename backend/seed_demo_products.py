"""Idempotent script to seed 33 synthetic demo products via CAMPUSLOOP live POST /listings API."""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request

API_BASE = os.environ.get(
    "CAMPUSLOOP_API_URL",
    "https://heq6vw2ep7.execute-api.ap-southeast-2.amazonaws.com",
).rstrip("/")

SELLERS = [
    {"sellerId": "usr_aarav", "sellerName": "Aarav Sharma"},
    {"sellerId": "usr_rohan", "sellerName": "Rohan Verma"},
]

IMG_ELECTRONICS = "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=600&q=80"
IMG_CALCULATOR = "https://images.unsplash.com/photo-1587145820266-a5951ee6f620?auto=format&fit=crop&w=600&q=80"
IMG_BOOKS = "https://images.unsplash.com/photo-1532012197267-da84d127e765?auto=format&fit=crop&w=600&q=80"
IMG_HOSTEL = "https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=600&q=80"
IMG_LAMP = "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=600&q=80"
IMG_LAB = "https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=600&q=80"
IMG_SPORTS = "https://images.unsplash.com/photo-1526232761682-d26e03ac148e?auto=format&fit=crop&w=600&q=80"
IMG_CYCLE = "https://images.unsplash.com/photo-1485965120184-e220f721d03e?auto=format&fit=crop&w=600&q=80"

PRODUCTS = [
    # ELECTRONICS (10)
    {
        "title": "Arduino Uno R3",
        "description": "Original ATmega328P microcontroller development board with USB cable. Tested for robotics and embedded labs.",
        "category": "Electronics",
        "price": 350,
        "condition": "Good",
        "listingType": "SALE",
        "semesterSwitch": True,
        "imageUrl": IMG_ELECTRONICS,
    },
    {
        "title": "Arduino Uno R3 Compatible Board",
        "description": "CH340 USB-to-serial Arduino Uno R3 compatible development board, clean pins, works with Arduino IDE.",
        "category": "Electronics",
        "price": 450,
        "condition": "Like New",
        "listingType": "SALE",
        "imageUrl": IMG_ELECTRONICS,
    },
    {
        "title": "Arduino Uno Basic Kit",
        "description": "Arduino Uno microcontroller board, breadboard, LEDs, resistors, and jumper wires for first-year electronics.",
        "category": "Electronics",
        "price": 499,
        "condition": "Good",
        "listingType": "SALE",
        "loopKit": True,
        "imageUrl": IMG_ELECTRONICS,
    },
    {
        "title": "Arduino Uno Robotics Kit",
        "description": "Arduino Uno development board with ultrasonic sensor, L298N motor driver, servo, and chassis wheels.",
        "category": "Electronics",
        "price": 850,
        "condition": "Like New",
        "listingType": "SALE",
        "loopKit": True,
        "semesterSwitch": True,
        "imageUrl": IMG_ELECTRONICS,
    },
    {
        "title": "Arduino Uno Development Kit",
        "description": "Complete Arduino Uno R3 development board bundle with OLED display, DHT11 sensor, relay, and carrying box.",
        "category": "Electronics",
        "price": 1200,
        "condition": "New",
        "listingType": "SALE",
        "loopKit": True,
        "imageUrl": IMG_ELECTRONICS,
    },
    {
        "title": "Casio FX-991ES Plus",
        "description": "Casio FX-991ES Plus scientific calculator (417 functions, natural textbook display). Exam-approved.",
        "category": "Electronics",
        "price": 450,
        "condition": "Good",
        "listingType": "SALE",
        "semesterSwitch": True,
        "imageUrl": IMG_CALCULATOR,
    },
    {
        "title": "Casio FX-991EX",
        "description": "Casio FX-991EX ClassWiz high-resolution scientific calculator with hard protective cover.",
        "category": "Electronics",
        "price": 750,
        "condition": "Like New",
        "listingType": "SALE",
        "imageUrl": IMG_CALCULATOR,
    },
    {
        "title": "Casio FX-82MS",
        "description": "Casio FX-82MS 2-line scientific calculator for engineering math, statistics, and semester exams.",
        "category": "Electronics",
        "price": 300,
        "condition": "Good",
        "listingType": "SALE",
        "imageUrl": IMG_CALCULATOR,
    },
    {
        "title": "ESP32 Development Board",
        "description": "Dual-core Wi-Fi + Bluetooth ESP32 development board (30-pin) for IoT and smart campus projects.",
        "category": "Electronics",
        "price": 380,
        "condition": "New",
        "listingType": "SALE",
        "imageUrl": IMG_ELECTRONICS,
    },
    {
        "title": "Raspberry Pi 4",
        "description": "Raspberry Pi 4 Model B single-board computer with heatsink case and USB-C power adapter.",
        "category": "Electronics",
        "price": 2800,
        "condition": "Good",
        "listingType": "SALE",
        "semesterSwitch": True,
        "imageUrl": IMG_ELECTRONICS,
    },
    # BOOKS & NOTES (6)
    {
        "title": "Data Structures and Algorithms Textbook",
        "description": "Comprehensive DSA reference book covering trees, graphs, dynamic programming, and lab exercises.",
        "category": "Books & Notes",
        "price": 350,
        "condition": "Good",
        "listingType": "SALE",
        "semesterSwitch": True,
        "imageUrl": IMG_BOOKS,
    },
    {
        "title": "Java Programming Textbook",
        "description": "Core Java & OOP textbook with clean pages, ideal for 2nd-year CS and IT coursework.",
        "category": "Books & Notes",
        "price": 250,
        "condition": "Good",
        "listingType": "SALE",
        "imageUrl": IMG_BOOKS,
    },
    {
        "title": "Python Programming Handbook",
        "description": "Concise Python programming handbook covering data structures, scripting, and problem sets.",
        "category": "Books & Notes",
        "price": 180,
        "condition": "Like New",
        "listingType": "SALE",
        "imageUrl": IMG_BOOKS,
    },
    {
        "title": "Engineering Mathematics Textbook",
        "description": "Linear algebra, calculus, Laplace transforms, and solved university question papers.",
        "category": "Books & Notes",
        "price": 300,
        "condition": "Good",
        "listingType": "SALE",
        "semesterSwitch": True,
        "imageUrl": IMG_BOOKS,
    },
    {
        "title": "Cloud Computing Study Notes",
        "description": "Printed + spiral-bound AWS, virtualization, and distributed systems exam revision notes.",
        "category": "Books & Notes",
        "price": 120,
        "condition": "Like New",
        "listingType": "SALE",
        "imageUrl": IMG_BOOKS,
    },
    {
        "title": "Computer Networks Textbook",
        "description": "Tanenbaum/Kurose-style Computer Networks textbook available for semester rental with solved notes.",
        "category": "Books & Notes",
        "price": 150,
        "condition": "Good",
        "listingType": "RENT",
        "rentalDuration": "Per Semester",
        "depositAmount": 200,
        "semesterSwitch": True,
        "imageUrl": IMG_BOOKS,
    },
    # HOSTEL ESSENTIALS (6)
    {
        "title": "Electric Kettle",
        "description": "1.5L stainless steel electric kettle with auto shut-off for hostel tea, coffee, and noodles.",
        "category": "Hostel Essentials",
        "price": 450,
        "condition": "Good",
        "listingType": "SALE",
        "semesterSwitch": True,
        "imageUrl": IMG_HOSTEL,
    },
    {
        "title": "Rechargeable Study Lamp",
        "description": "Foldable LED rechargeable study lamp with 3 brightness modes and USB charging cable.",
        "category": "Hostel Essentials",
        "price": 250,
        "condition": "Like New",
        "listingType": "SALE",
        "imageUrl": IMG_LAMP,
    },
    {
        "title": "Extension Board",
        "description": "4-socket surge-protected extension board with 2-meter heavy-duty cord for hostel desks.",
        "category": "Hostel Essentials",
        "price": 180,
        "condition": "Good",
        "listingType": "SALE",
        "imageUrl": IMG_HOSTEL,
    },
    {
        "title": "Portable Table Fan",
        "description": "Compact low-noise portable table fan for hostel rooms and late-night study sessions.",
        "category": "Hostel Essentials",
        "price": 350,
        "condition": "Good",
        "listingType": "SALE",
        "semesterSwitch": True,
        "imageUrl": IMG_HOSTEL,
    },
    {
        "title": "Hostel Starter Kit",
        "description": "Complete hostel starter LoopKit bundle: bucket, mug, hangers, laundry bag, and desk organizer.",
        "category": "Hostel Essentials",
        "price": 850,
        "condition": "Like New",
        "listingType": "SALE",
        "loopKit": True,
        "semesterSwitch": True,
        "imageUrl": IMG_HOSTEL,
    },
    {
        "title": "Foldable Laptop Table",
        "description": "Sturdy foldable wooden bed/laptop table with cup holder and tablet slot.",
        "category": "Hostel Essentials",
        "price": 400,
        "condition": "Good",
        "listingType": "SALE",
        "imageUrl": IMG_HOSTEL,
    },
    # LAB & ENGINEERING (5)
    {
        "title": "Digital Multimeter",
        "description": "AC/DC voltage, current, resistance, and continuity digital multimeter with test probes.",
        "category": "Lab & Engineering",
        "price": 350,
        "condition": "Like New",
        "listingType": "SALE",
        "imageUrl": IMG_LAB,
    },
    {
        "title": "Breadboard and Jumper Wire Kit",
        "description": "830-point solderless breadboard with 65 male-to-male/female jumper wires and power module.",
        "category": "Lab & Engineering",
        "price": 150,
        "condition": "New",
        "listingType": "SALE",
        "loopKit": True,
        "imageUrl": IMG_LAB,
    },
    {
        "title": "Engineering Drawing Kit",
        "description": "Mini drafter, compass box, set squares, and sheet container tube for engineering graphics.",
        "category": "Lab & Engineering",
        "price": 250,
        "condition": "Good",
        "listingType": "SALE",
        "loopKit": True,
        "semesterSwitch": True,
        "imageUrl": IMG_LAB,
    },
    {
        "title": "White Lab Coat",
        "description": "Clean full-sleeve cotton white lab coat/apron (Medium/Large) for chemistry and workshop labs.",
        "category": "Lab & Engineering",
        "price": 120,
        "condition": "Like New",
        "listingType": "RENT",
        "rentalDuration": "Per Semester",
        "depositAmount": 150,
        "imageUrl": IMG_LAB,
    },
    {
        "title": "Soldering Iron Kit",
        "description": "25W soldering iron with stand, solder wire, flux, and desoldering pump for PCB labs.",
        "category": "Lab & Engineering",
        "price": 450,
        "condition": "Good",
        "listingType": "SALE",
        "loopKit": True,
        "imageUrl": IMG_LAB,
    },
    # SPORTS & MOBILITY (6)
    {
        "title": "Yonex Badminton Racket",
        "description": "Lightweight Yonex graphite badminton racket with fresh grip and zip cover.",
        "category": "Sports & Fitness",
        "price": 250,
        "condition": "Good",
        "listingType": "RENT",
        "rentalDuration": "Per Semester",
        "depositAmount": 200,
        "imageUrl": IMG_SPORTS,
    },
    {
        "title": "Li-Ning Badminton Racket",
        "description": "Li-Ning high-tension badminton racket, great smash balance, includes cover.",
        "category": "Sports & Fitness",
        "price": 450,
        "condition": "Like New",
        "listingType": "SALE",
        "imageUrl": IMG_SPORTS,
    },
    {
        "title": "Cricket Bat",
        "description": "Kashmir willow full-size cricket bat with grip, ideal for inter-hostel tournaments.",
        "category": "Sports & Fitness",
        "price": 350,
        "condition": "Good",
        "listingType": "RENT",
        "rentalDuration": "Per Month",
        "depositAmount": 300,
        "imageUrl": IMG_SPORTS,
    },
    {
        "title": "Football",
        "description": "Size-5 stitched match football, holds air well, ready for campus ground games.",
        "category": "Sports & Fitness",
        "price": 280,
        "condition": "Good",
        "listingType": "SALE",
        "imageUrl": IMG_SPORTS,
    },
    {
        "title": "Mountain Bicycle",
        "description": "Sturdy MTB campus bicycle with front suspension, bell, and number lock for daily commute.",
        "category": "Cycles & Mobility",
        "price": 300,
        "condition": "Good",
        "listingType": "RENT",
        "rentalDuration": "Per Month",
        "depositAmount": 500,
        "imageUrl": IMG_CYCLE,
    },
    {
        "title": "Gear Bicycle",
        "description": "21-speed gear bicycle with disc brakes and mudguards, smooth shifting across campus slopes.",
        "category": "Cycles & Mobility",
        "price": 600,
        "condition": "Like New",
        "listingType": "RENT",
        "rentalDuration": "Per Month",
        "depositAmount": 700,
        "semesterSwitch": True,
        "imageUrl": IMG_CYCLE,
    },
]


def http_json(method: str, path: str, body: dict | None = None) -> tuple[int, dict]:
    url = f"{API_BASE}{path}"
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode("utf-8"))


def main() -> None:
    assert len(PRODUCTS) == 33, f"Expected 33 products, found {len(PRODUCTS)}"

    code, existing_res = http_json("GET", "/listings")
    if code != 200:
        raise RuntimeError(f"Failed to fetch existing listings: {code} {existing_res}")

    existing_keys = {
        (item.get("sellerId"), item.get("title"), float(item.get("price", 0)))
        for item in existing_res.get("listings", [])
    }

    inserted = 0
    skipped = 0
    auto_matches_total = 0

    for idx, prod in enumerate(PRODUCTS):
        seller = SELLERS[idx % len(SELLERS)]
        key = (seller["sellerId"], prod["title"], float(prod["price"]))
        if key in existing_keys:
            skipped += 1
            print(f"[SKIP] Duplicate: {prod['title']} ({seller['sellerName']}, ₹{prod['price']})")
            continue

        payload = {
            **prod,
            "campus": "Main Campus",
            "sellerId": seller["sellerId"],
            "sellerName": seller["sellerName"],
        }
        code, res = http_json("POST", "/listings", payload)
        if code != 201:
            raise RuntimeError(f"Failed to insert {prod['title']}: {code} {res}")

        inserted += 1
        existing_keys.add(key)
        matches = res.get("autoMatchCount", 0)
        auto_matches_total += matches
        print(f"[OK {inserted:02d}] {res['listing']['id']} | {prod['title']} | ₹{prod['price']} | {prod['listingType']} | autoMatches={matches}")

    print(f"\nDone: inserted={inserted}, skipped={skipped}, autoMatchesTriggered={auto_matches_total}")


if __name__ == "__main__":
    main()
