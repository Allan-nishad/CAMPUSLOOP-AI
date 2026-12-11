"""Seed synthetic demo data into the CampusLoop DynamoDB table."""

from __future__ import annotations

import os
import boto3
from lambda_function import to_ddb, now_iso

TABLE_NAME = os.environ.get("TABLE_NAME", "CampusLoop")
REGION = os.environ.get("AWS_REGION", "ap-southeast-2")


def get_seed_items() -> list[dict]:
    ts = now_iso()
    users = [
        {
            "id": "usr_aarav",
            "entityType": "USER",
            "name": "Aarav Sharma",
            "role": "Final Year CS • Hostel B",
            "campus": "Main Campus",
            "contact": "aarav.demo@campusloop.edu | +91-90001-11001 (Demo)",
            "createdAt": ts,
        },
        {
            "id": "usr_priya",
            "entityType": "USER",
            "name": "Priya Nair",
            "role": "2nd Year ECE • Hostel G",
            "campus": "Main Campus",
            "contact": "priya.demo@campusloop.edu | +91-90002-22002 (Demo)",
            "createdAt": ts,
        },
        {
            "id": "usr_rohan",
            "entityType": "USER",
            "name": "Rohan Verma",
            "role": "3rd Year Mech • Hostel D",
            "campus": "Main Campus",
            "contact": "rohan.demo@campusloop.edu | +91-90003-33003 (Demo)",
            "createdAt": ts,
        },
    ]

    listings = [
        {
            "id": "lst_calc01",
            "entityType": "LISTING",
            "title": "Casio fx-991EX ClassWiz Scientific Calculator",
            "description": "Used for 2 semesters, solar + battery working, includes slide-on hard case.",
            "category": "Electronics",
            "price": 650,
            "condition": "Like New",
            "listingType": "SALE",
            "status": "AVAILABLE",
            "campus": "Main Campus",
            "sellerId": "usr_aarav",
            "sellerName": "Aarav Sharma",
            "loopKit": False,
            "semesterSwitch": True,
            "imageUrl": "https://images.unsplash.com/photo-1587145820266-a5951ee6f620?auto=format&fit=crop&w=600&q=80",
            "createdAt": ts,
        },
        {
            "id": "lst_lamp02",
            "entityType": "LISTING",
            "title": "Rechargeable LED Study Desk Lamp (3-Mode)",
            "description": "Warm/cool dimming, USB-C rechargeable, ideal for late-night hostel study.",
            "category": "Hostel Essentials",
            "price": 420,
            "condition": "Good",
            "listingType": "SALE",
            "status": "AVAILABLE",
            "campus": "Main Campus",
            "sellerId": "usr_rohan",
            "sellerName": "Rohan Verma",
            "loopKit": False,
            "semesterSwitch": False,
            "imageUrl": "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=600&q=80",
            "createdAt": ts,
        },
        {
            "id": "lst_book03",
            "entityType": "LISTING",
            "title": "Introduction to Algorithms (CLRS 4th Ed) + Handwritten Notes",
            "description": "Clean pages, no torn corners, includes DSA midsem/endsem solved sheets.",
            "category": "Books & Notes",
            "price": 300,
            "condition": "Good",
            "listingType": "RENT",
            "status": "AVAILABLE",
            "campus": "Main Campus",
            "sellerId": "usr_aarav",
            "sellerName": "Aarav Sharma",
            "rentalDuration": "Per Semester",
            "depositAmount": 250,
            "depositNote": "Simulated refundable deposit (no real payment gateway).",
            "loopKit": False,
            "semesterSwitch": True,
            "imageUrl": "https://images.unsplash.com/photo-1532012197267-da84d127e765?auto=format&fit=crop&w=600&q=80",
            "createdAt": ts,
        },
        {
            "id": "lst_kit04",
            "entityType": "LISTING",
            "title": "Freshers Hostel Starter LoopKit (Kettle + Extension + Bucket)",
            "description": "Complete bundle for incoming hostelers: 1.5L electric kettle, 4-socket surge strip, and storage crate.",
            "category": "Hostel Essentials",
            "price": 1150,
            "condition": "Like New",
            "listingType": "SALE",
            "status": "AVAILABLE",
            "campus": "Main Campus",
            "sellerId": "usr_aarav",
            "sellerName": "Aarav Sharma",
            "loopKit": True,
            "semesterSwitch": True,
            "imageUrl": "https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=600&q=80",
            "createdAt": ts,
        },
        {
            "id": "lst_cycle05",
            "entityType": "LISTING",
            "title": "Hercules Roadeo Single-Speed Campus Cycle",
            "description": "Fresh brake pads, includes number lock and bell. Great for quick rides to lecture halls.",
            "category": "Cycles & Mobility",
            "price": 450,
            "condition": "Good",
            "listingType": "RENT",
            "status": "AVAILABLE",
            "campus": "Main Campus",
            "sellerId": "usr_rohan",
            "sellerName": "Rohan Verma",
            "rentalDuration": "Per Month",
            "depositAmount": 500,
            "depositNote": "Simulated refundable deposit (no real payment gateway).",
            "loopKit": False,
            "semesterSwitch": False,
            "imageUrl": "https://images.unsplash.com/photo-1485965120184-e220f721d03e?auto=format&fit=crop&w=600&q=80",
            "createdAt": ts,
        },
        {
            "id": "lst_lab06",
            "entityType": "LISTING",
            "title": "Engineering Graphics Mini Drafter & Lab Coat Kit",
            "description": "Full drawing board clip set, compass, and size-M white lab apron.",
            "category": "Lab & Engineering",
            "price": 380,
            "condition": "Like New",
            "listingType": "SALE",
            "status": "AVAILABLE",
            "campus": "Main Campus",
            "sellerId": "usr_rohan",
            "sellerName": "Rohan Verma",
            "loopKit": True,
            "semesterSwitch": True,
            "imageUrl": "https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=600&q=80",
            "createdAt": ts,
        },
    ]

    requests = [
        {
            "id": "req_demo01",
            "entityType": "REQUEST",
            "userId": "usr_priya",
            "userName": "Priya Nair",
            "query": "Need an Arduino Uno starter kit under 900 for robotics lab",
            "item": "Arduino Uno starter kit",
            "keywords": ["arduino", "uno", "starter", "kit", "robotics"],
            "category": "Electronics",
            "maxBudget": 900,
            "urgency": "HIGH",
            "listingType": "SALE",
            "campus": "Main Campus",
            "status": "PENDING",
            "matchedListingIds": [],
            "createdAt": ts,
        },
        {
            "id": "req_demo02",
            "entityType": "REQUEST",
            "userId": "usr_priya",
            "userName": "Priya Nair",
            "query": "Looking to rent a badminton racket for this semester under 300",
            "item": "Badminton racket",
            "keywords": ["badminton", "racket"],
            "category": "Sports & Fitness",
            "maxBudget": 300,
            "urgency": "LOW",
            "listingType": "RENT",
            "campus": "Main Campus",
            "status": "PENDING",
            "matchedListingIds": [],
            "createdAt": ts,
        },
    ]

    return users + listings + requests


def seed_table() -> None:
    dynamodb = boto3.resource("dynamodb", region_name=REGION)
    table = dynamodb.Table(TABLE_NAME)
    items = get_seed_items()
    for item in items:
        table.put_item(Item=to_ddb(item))
    print(f"Seeded {len(items)} items into DynamoDB table '{TABLE_NAME}' ({REGION}).")


if __name__ == "__main__":
    seed_table()
