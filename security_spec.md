# Especificación de Seguridad Firestore — Folio

## 1. Invariantes de Datos
1. **Aislamiento de Perfil (`/users/{userId}`)**: Solo el propietario autenticado (`request.auth.uid == userId`) con correo verificado puede leer, crear o actualizar su perfil de coleccionista. No se almacena PII (correo, teléfono, dirección).
2. **Propiedad de Cartas (`/users/{userId}/cards/{instanceId}`)**: Toda instancia de carta pertenece estrictamente al `userId` de su ruta (`ownerId == userId == request.auth.uid`), con límites de longitud en `cardId`, `finishId`, `instanceId` y `createdAt == request.time`.
3. **Máquina de Estados de Intercambio (`/trades/{tradeCode}`)**:
   - Solo usuarios autenticados y verificados pueden crear un intercambio con `creatorId == request.auth.uid`, `status == 'open'`, sin `responderId` ni `responderCard`.
   - Nadie puede aceptar su propio intercambio (`incoming().responderId == request.auth.uid && existing().creatorId != request.auth.uid`).
   - Solo el creador puede cancelar un intercambio abierto (`open -> cancelled`) o reclamar uno completado (`completed -> claimed`).
   - Los estados terminales (`cancelled`, `claimed`) bloquean cualquier actualización futura.
   - `allow list` exige `resource.data.creatorId == request.auth.uid || resource.data.responderId == request.auth.uid` (prohibido listar intercambios privados ajenos).

## 2. Payloads Adversarios ("Dirty Dozen")
1. **Identity Spoofing en Perfil**: Crear `/users/victim` autenticado como `attacker`. -> `PERMISSION_DENIED`.
2. **Shadow Field en Perfil**: Actualizar `/users/attacker` incluyendo `isAdmin: true`. -> `PERMISSION_DENIED` (`hasOnly`).
3. **Array Ilimitado en Showcase**: Enviar `showcaseSlots` con 25 elementos (máximo 6). -> `PERMISSION_DENIED`.
4. **Card Ownership Spoofing**: Crear `/users/attacker/cards/c1` con `ownerId: 'victim'`. -> `PERMISSION_DENIED`.
5. **Timestamp Falsificado en Card**: Crear carta con `createdAt` distinto a `request.time`. -> `PERMISSION_DENIED`.
6. **ID Poisoning**: Crear documento con `tradeCode` de 500 caracteres o caracteres inválidos (`../admin`). -> `PERMISSION_DENIED` (`isValidId`).
7. **Self-Trade Exploit**: Creador intenta aceptar su propio código (`responderId == creatorId`). -> `PERMISSION_DENIED`.
8. **State Shortcutting**: Pasar un intercambio directamente de `open` a `claimed` sin `responderId`. -> `PERMISSION_DENIED`.
9. **Terminal State Tampering**: Modificar un intercambio ya en estado `claimed` o `cancelled`. -> `PERMISSION_DENIED`.
10. **OfferedCard Swap Attack**: Responder intenta cambiar `offeredCard` al aceptar un intercambio. -> `PERMISSION_DENIED`.
11. **List Scraping**: Ejecutar `list` sobre `/trades` sin filtro donde `creatorId` o `responderId` sea el usuario actual. -> `PERMISSION_DENIED`.
12. **Unverified Email Write**: Usuario con `email_verified: false` intenta crear intercambio o perfil. -> `PERMISSION_DENIED`.
