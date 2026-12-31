/*
 * Libration
 * Copyright (C) 2026 Ken McDonald
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, version 3.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.
 */
/**
 * The two codes of an airline: passengers see the short one (`LH 401`), aircraft transmit the long
 * one (`DLH401`). Where flights of one short code fly under several long ones, the usual comes first.
 */

export type Airline = {
  readonly iata: string;
  readonly icao: readonly string[];
  readonly name: string;
};

const TABLE = `
AA AAL American Airlines
AC ACA Air Canada
AD AZU Azul
AF AFR Air France
AH DAH Air Algérie
AI AIC Air India
AK AXM AirAsia
AM AMX Aeroméxico
AR ARG Aerolíneas Argentinas
AS ASA Alaska Airlines
AT RAM Royal Air Maroc
AV AVA Avianca
AY FIN Finnair
AZ ITY ITA Airways
A3 AEE Aegean Airlines
B6 JBU JetBlue
BA BAW,SHT,CFE British Airways
BF FBU French bee
BG BBC Biman Bangladesh
BI RBA Royal Brunei
BR EVA EVA Air
BT BTI airBaltic
BY TOM TUI Airways
CA CCA Air China
CI CAL China Airlines
CM CMP Copa Airlines
CX CPA Cathay Pacific
CZ CSN China Southern
D8 NSZ,IBK Norwegian Air Sweden
DE CFG Condor
DL DAL Delta Air Lines
DY NOZ,NAX Norwegian
EI EIN Aer Lingus
EK UAE Emirates
ET ETH Ethiopian Airlines
EW EWG Eurowings
EY ETD Etihad
F9 FFT Frontier
FI ICE Icelandair
FM CSH Shanghai Airlines
FR RYR Ryanair
FX FDX FedEx
FZ FDB flydubai
G3 GLO Gol
G4 AAY Allegiant
GA GIA Garuda Indonesia
GF GFA Gulf Air
HA HAL Hawaiian Airlines
HO DKH Juneyao Air
HU CHH Hainan Airlines
HV TRA Transavia
HX CRK Hong Kong Airlines
HY UZB Uzbekistan Airways
IB IBE Iberia
IX AXB Air India Express
JD CBJ Capital Airlines
JL JAL Japan Airlines
JQ JST Jetstar
JU ASL Air Serbia
KC KZR Air Astana
KE KAL Korean Air
KL KLM KLM
KM KMM KM Malta Airlines
KQ KQA Kenya Airways
KU KAC Kuwait Airways
LA LAN,TAM LATAM
LG LGL Luxair
LH DLH,CLH Lufthansa
LO LOT LOT
LS EXS Jet2
LX SWR Swiss
LY ELY El Al
ME MEA Middle East Airlines
MF CXA XiamenAir
MH MAS Malaysia Airlines
MK MAU Air Mauritius
MS MSR EgyptAir
MU CES China Eastern
NH ANA ANA
NK NKS Spirit
NO NOS Neos
NZ ANZ Air New Zealand
OA OAL Olympic Air
OD MXD Batik Air Malaysia
OK CSA Czech Airlines
OR TFL TUI fly Netherlands
OS AUA Austrian
OU CTN Croatia Airlines
OZ AAR Asiana
PC PGT Pegasus
PD POE Porter Airlines
PG BKP Bangkok Airways
PK PIA Pakistan International
PR PAL Philippine Airlines
PS AUI Ukraine International
QF QFA Qantas
QR QTR Qatar Airways
RJ RJA Royal Jordanian
RO ROT Tarom
S7 SBI S7 Airlines
SA SAA South African Airways
SC CDG Shandong Airlines
SG SEJ SpiceJet
SK SAS SAS
SN BEL Brussels Airlines
SQ SIA Singapore Airlines
SU AFL Aeroflot
SV SVA Saudia
SY SCX Sun Country
TG THA Thai Airways
TK THY Turkish Airlines
TO TVF Transavia France
TP TAP TAP Air Portugal
TR TGW Scoot
TS TSC Air Transat
TU TAR Tunisair
TW TWB T'way Air
TX FWI Air Caraïbes
U2 EZY,EJU,EZS easyJet
UA UAL United Airlines
UL ALK SriLankan Airlines
UO HKE HK Express
UU REU Air Austral
UX AEA Air Europa
VA VOZ Virgin Australia
VB VIV Viva
VF TKJ AJet
VJ VJC VietJet
VN HVN Vietnam Airlines
VS VIR Virgin Atlantic
VY VLG Vueling
W4 WMT Wizz Air Malta
W6 WZZ Wizz Air
W9 WUK Wizz Air UK
WB RWD RwandAir
WF WIF Widerøe
WN SWA Southwest
WS WJA WestJet
WY OMA Oman Air
X3 TUI TUI fly
XY KNE flynas
Y4 VOI Volaris
ZH CSZ Shenzhen Airlines
3U CSC Sichuan Airlines
4Y OCN Discover Airlines
5J CEB Cebu Pacific
5X UPS UPS
6E IGO IndiGo
7C JJA Jeju Air
9C CQH Spring Airlines
`;

export const AIRLINES: readonly Airline[] = TABLE.trim()
  .split("\n")
  .map((line) => {
    const [iata, icao, ...name] = line.split(" ");
    return { iata: iata!, icao: icao!.split(","), name: name.join(" ") };
  });
