**Live site:** https://sportsphere-alpha.vercel.app

<img width="1600" height="600" alt="SportSphere banner" src="https://github.com/user-attachments/assets/c1278045-a6ab-4941-923c-2f5bf1cd4bca" />


<div align="center">

# SportSphere

### Discover talent. Connect through sport. Create opportunities.

A sports networking platform concept designed to connect athletes with clubs, coaches, scouts, and sponsors through one professional digital ecosystem.

[**Explore the Interactive Prototype**](https://malakgalall.github.io/pm-project/)

<br />

**Graduation Project · Project Management · System Analysis & Design**

</div>

---

## Table of Contents

- [Overview](#overview)
- [The Problem](#the-problem)
- [Our Solution](#our-solution)
- [Platform Ecosystem](#platform-ecosystem)
- [Core Features](#core-features)
- [How It Works](#how-it-works)
- [Project Scope](#project-scope)
- [Project Documentation](#project-documentation)
- [Prototype](#prototype)
- [Project Management Approach](#project-management-approach)
- [Future Enhancements](#future-enhancements)
- [Project Team](#project-team)
- [Disclaimer](#disclaimer)

---

## Overview

**SportSphere** is a sports networking platform concept built to make athletic talent more visible and accessible to the people and organizations that can help athletes advance their careers.

The platform brings athletes and sports industry stakeholders together in a centralized digital environment where athletes can showcase their profiles, achievements, skills, statistics, and sports videos.

At the same time, clubs, coaches, scouts, and sponsors can discover athletes, evaluate their capabilities, and identify potential opportunities for collaboration.

SportSphere aims to bridge the gap between athletic talent and professional opportunities by making sports networking more accessible, organized, and opportunity-driven.

### Our Mission

> To make athletic talent more visible, accessible, and connected to the right opportunities — helping athletes take the next step in their sporting careers.

---

## The Problem

Athletes often rely on fragmented channels to showcase their abilities and connect with the sports industry.

Traditional networking methods can make it difficult to:

- Present achievements and athletic experience in one professional profile.
- Reach clubs, coaches, scouts, and sponsors beyond existing networks.
- Discover relevant sporting opportunities.
- Evaluate athletes using consistent and accessible information.
- Maintain professional connections within the sports ecosystem.

For talent seekers, identifying promising athletes can also require searching across multiple platforms and sources.

**SportSphere addresses this challenge by bringing athlete discovery and sports networking into one proposed platform.**

---

## Our Solution

SportSphere provides a centralized environment for two primary user groups.

| Athletes | Talent Seekers |
|---|---|
| Build professional sports profiles | Discover athlete profiles |
| Showcase achievements and statistics | Evaluate athletic capabilities |
| Upload or showcase sports videos | Search and filter potential talent |
| Explore sporting opportunities | Publish and manage opportunities |
| Connect with relevant stakeholders | Shortlist athletes for consideration |

The platform is designed around a simple principle:

**Make talent easier to discover, and make opportunities easier to reach.**

---

## Platform Ecosystem

SportSphere connects the major participants in the sports networking process.

```mermaid
flowchart TB
    A["Athletes"]

    subgraph Platform["SportSphere Platform"]
        B["Professional Athlete Profiles"]
        C["Talent Discovery"]
        D["Sports Opportunities"]
        E["Networking & Communication"]
        F["Administration & Moderation"]
    end

    G["Clubs"]
    H["Coaches"]
    I["Scouts"]
    J["Sponsors"]

    A --> B
    B --> C
    C --> G
    C --> H
    C --> I
    C --> J

    G --> D
    H --> D
    I --> D
    J --> D

    D --> A
    A <--> E
    G <--> E
    H <--> E
    I <--> E
    J <--> E

    F -. "Platform oversight" .-> Platform
```

### Stakeholders

| Stakeholder | Role in the Platform |
|---|---|
| Athletes | Showcase talent and explore opportunities |
| Clubs | Discover and recruit potential athletes |
| Coaches | Identify athletes and connect with talent |
| Scouts | Search for promising sporting talent |
| Sponsors | Discover athletes for potential partnerships |
| Administrators | Support platform governance and moderation |

---

## Core Features

### 01 — Athlete Profiles

Athletes can create professional digital profiles containing:

- Personal and sporting information
- Athletic achievements
- Performance statistics
- Skills and experience
- Sports videos

The goal is to provide a structured representation of an athlete's sporting identity.

### 02 — Talent Discovery

Talent seekers can explore athlete profiles and identify potential candidates based on relevant criteria.

The proposed discovery experience includes:

- Athlete search
- Profile exploration
- Filtering by relevant attributes
- Athlete shortlisting

### 03 — Sports Opportunities

The platform is designed to help athletes discover opportunities offered by sports organizations and industry stakeholders.

Examples include:

- Club recruitment opportunities
- Coaching-related opportunities
- Scouting opportunities
- Sponsorship opportunities

### 04 — Opportunity Management

Clubs, coaches, scouts, and other authorized talent seekers can publish and manage sporting opportunities.

This creates a structured connection between opportunity providers and athletes looking for their next step.

### 05 — Messaging & Notifications

A proposed communication feature enables users to connect directly and receive relevant notifications.

This supports networking and helps users stay informed about potential opportunities and interactions.

### 06 — Administration & Moderation

An administrative dashboard is proposed to support:

- User verification
- Report management
- Platform moderation
- General administrative oversight

---

## How It Works

The following diagram illustrates the intended athlete-to-opportunity journey.

```mermaid
flowchart TD
    A(["Athlete joins SportSphere"])
    B["Create a professional profile"]
    C["Add achievements, statistics and videos"]
    D["Explore the platform"]
    E["Discover relevant opportunities"]
    F["Connect with clubs, coaches or scouts"]
    G["Potential sporting opportunity"]

    A --> B
    B --> C
    C --> D
    D --> E
    E --> F
    F --> G

    G -.->|"Continue networking"| D
```

### Talent Discovery Journey

```mermaid
flowchart LR
    A["Talent Seeker"] --> B["Search Athletes"]
    B --> C["Review Profiles"]
    C --> D["Shortlist Candidates"]
    D --> E["Explore Opportunities"]
    E --> F["Connect with Athletes"]
```

These diagrams represent the proposed platform workflow and should not be interpreted as proof that every step is implemented in the current prototype.

---

## Project Scope

SportSphere was developed as a graduation project combining product design, system analysis, and project management.

The project focuses on defining a sports networking platform and presenting its proposed user experience through an interactive prototype.

### In Scope

- Sports networking platform concept
- Athlete and talent-seeker user journeys
- Core platform feature definition
- System analysis and design
- Project management documentation
- Interactive UI prototype

### Not Confirmed as Implemented

The repository currently presents a prototype and supporting project documentation.

The following capabilities should be treated as proposed platform functionality unless verified in a working implementation:

- Production authentication and authorization
- Persistent database storage
- Real athlete data integration
- Functional recruitment workflows
- Production messaging infrastructure
- Live notification delivery
- Real payment or sponsorship transactions

---

## Source Code & Running Locally

The prototype source is in [`prototype/`](./prototype/). It is a static web app (HTML, CSS and vanilla JavaScript) with no build step.

```bash
# Requirements: Node.js 18+ (only for the local web server and tests)
npx http-server prototype -p 8080   # then open http://localhost:8080
```

To try each role, open **Log in** and choose a demo account: Omar Hassan (Athlete), Karim Adel (Scout), Smouha SC (Club) or Mona Ibrahim (Admin).

**Tests:** see [`tests/README.md`](./tests/README.md). GitHub Actions runs the end-to-end suite on every change.

**Deploy:** drag the `prototype/` folder onto [Netlify Drop](https://app.netlify.com/drop) or Vercel, or turn on GitHub Pages (Settings → Pages → Source: GitHub Actions) to use the included workflow.

---

## Project Documentation

The repository contains the supporting documentation produced for the project.

| Document | Description |
|---|---|
| [Project Management Graduation Plan](./Project_Management_Graduation_Project_Management_Plan.docx) | Graduation project management documentation |
| [SportSphere Prototype Documentation](./SportSphere%20%E2%80%93%20Prototype%20Documentation.pdf) | Documentation of the interactive prototype |
| [SportSphere Project Management Plan](./SportSphere%20%E2%80%94%20Project%20Management%20Plan.pdf) | Project planning and management details |
| [System Analysis & Design](./SportSphere_System_Analysis_and_Design_v1.pdf) | System analysis and design documentation |
| [Test Plan & Test Cases](./docs/testing/Test_Plan_and_Test_Cases.md) | Test strategy, 67 test cases with results, usability script, traceability |
| [Bug Reports](./docs/testing/Bug_Reports.md) | Defect log with severity, status and resolution |
| [Automated Tests](./tests/README.md) | Playwright end-to-end tests for the prototype |
| [User Manual](./docs/User_Manual.md) | Step-by-step guide for athletes, talent seekers, clubs and admins |
| [Technical Documentation](./docs/Technical_Documentation.md) | Architecture, database schema and API documentation |
| [Change Requests](./docs/decisions/Change_Requests.md) | Change log and deliverable map |

These documents provide additional context beyond the overview presented in this README.

---

## Prototype

<div align="center">

### Experience SportSphere

Explore the interactive prototype to understand the proposed interface, navigation, and user experience.

[**Launch SportSphere Prototype →**](https://sportsphere-liard.vercel.app/)

</div>

The prototype demonstrates the initial design vision of SportSphere using sample data.

It is intended to communicate the platform's concept and user experience rather than represent a fully deployed production system.

---

## Project Management Approach

SportSphere was developed as a project management graduation project.

The project combines product definition and system design with structured project planning and documentation.

The project management work supports the organization of project objectives, requirements, deliverables, and overall execution.

### Project Lifecycle

```mermaid
flowchart LR
    A["Initiation"]
    B["Planning"]
    C["Analysis & Design"]
    D["Prototype Development"]
    E["Review & Documentation"]
    F["Project Closure"]

    A --> B --> C --> D --> E --> F
```

The lifecycle above represents a high-level project structure. Refer to the project management documents for the detailed planning and deliverables.

---

## Future Enhancements

The following enhancements represent potential directions for evolving SportSphere beyond its current prototype stage.

- User authentication and role-based access control
- Verified athlete profiles
- Advanced athlete search and filtering
- Real opportunity publishing and application workflows
- Secure messaging between users
- Notification system
- Athlete performance analytics
- Responsive mobile experience
- Improved moderation and reporting tools

These are proposed enhancements, not a statement of completed functionality.

---

## Project Team

SportSphere was developed as a graduation project.

The project combines product vision, system analysis, design, and project management to explore how a digital platform can improve sports networking and talent discovery.

---

## Disclaimer

SportSphere is an academic graduation project and a proposed sports networking platform.

The linked prototype demonstrates the initial design vision using sample data. It does not represent a production-ready recruitment, networking, or sponsorship platform.

All platform capabilities described in this README should be understood in the context of the project's documented scope and prototype stage.

---



**SportSphere**

*Connecting athletic talent with opportunity.*



