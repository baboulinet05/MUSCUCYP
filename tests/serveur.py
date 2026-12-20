"""Serveur de test : sert le dossier de l'appli, et sait faire semblant d'être
très lent sur la page d'accueil.

Le but est de reproduire le cas réel qui piégeait l'appli : un réseau joignable
mais qui ne répond pas (wifi de salle de sport, 4G en sous-sol). Le service
worker attendait alors la réponse sans jamais se rabattre sur le cache.

Quand le fichier passé en 3e argument existe, toute demande de la page d'accueil
dort 25 secondes. Le reste est servi normalement.
"""
import http.server
import os
import socketserver
import sys
import time

RACINE = sys.argv[1]
PORT = int(sys.argv[2])
TEMOIN = sys.argv[3] if len(sys.argv) > 3 else None
ATTENTE = 25


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=RACINE, **k)

    def do_GET(self):
        chemin = self.path.split('?')[0]
        if TEMOIN and os.path.exists(TEMOIN) and chemin in ('/', '/index.html'):
            time.sleep(ATTENTE)
        return super().do_GET()

    def log_message(self, *a):
        pass


socketserver.ThreadingTCPServer.allow_reuse_address = True
socketserver.ThreadingTCPServer(('127.0.0.1', PORT), Handler).serve_forever()
