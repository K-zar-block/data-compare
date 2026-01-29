# Configuration Microsoft Entra ID pour Azure Synapse

Ce guide explique comment configurer l'accès Azure Synapse avec authentification Microsoft Entra ID (anciennement Azure AD).

## Authentification Interactive Simplifiée

L'application utilise maintenant l'authentification interactive par navigateur. **Vous n'avez plus besoin de créer une application Azure AD !**

## Comment ça fonctionne

1. Sélectionnez "Microsoft Entra ID (Azure AD)" comme type d'authentification
2. Entrez votre adresse email Office 365 (optionnel, pour pré-remplir le formulaire)
3. Cliquez sur "Load from Synapse"
4. **Un navigateur s'ouvrira automatiquement** avec la page de connexion Microsoft
5. Connectez-vous avec votre compte Office 365
6. Approuvez l'accès si demandé
7. Le navigateur se fermera et l'application chargera les données

## Prérequis

- Un compte Azure avec accès à Azure Synapse
- Un compte Office 365 / Microsoft Entra ID

## Configuration dans Azure Synapse

Votre administrateur doit exécuter cette requête SQL dans Synapse pour vous donner l'accès :

```sql
CREATE USER [votre.email@company.com] FROM EXTERNAL PROVIDER;
EXEC sp_addrolemember 'db_datareader', 'votre.email@company.com';
```

## Support MFA

L'authentification interactive **supporte automatiquement le MFA** (authentification multifacteur). Vous serez simplement invité à valider avec votre méthode MFA habituelle (SMS, application, etc.) lors de la connexion dans le navigateur.

## Avantages de cette approche

✅ Pas besoin de créer une application Azure AD  
✅ Pas besoin de Tenant ID ou Client ID  
✅ Pas besoin d'entrer votre mot de passe dans l'application  
✅ Support MFA automatique  
✅ Utilise le flux d'authentification Microsoft standard  
✅ Plus sécurisé (authentification dans le navigateur)

## Dépannage

### Erreur : "Login failed for user"
- Vérifiez que votre utilisateur a été créé dans Synapse avec la commande CREATE USER
- Vérifiez les permissions avec sp_addrolemember

### Le navigateur ne s'ouvre pas
- Vérifiez que votre navigateur par défaut est configuré correctement
- Essayez de redémarrer l'application

### Erreur : "AADSTS50020: User account from identity provider does not exist"
- Votre compte n'a pas accès à cette ressource Azure
- Contactez votre administrateur Azure

## Sécurité

✅ Cette méthode est **plus sécurisée** car :
- Vous ne tapez jamais votre mot de passe dans l'application
- L'authentification se fait directement avec Microsoft
- Les tokens sont gérés de manière sécurisée par Azure Identity

