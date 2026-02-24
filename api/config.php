<?php
/**
 * config.php
 * ─────────────────────────────────────────────────────────────────────────
 * FILL IN YOUR INFINITYFREE DATABASE DETAILS HERE.
 * Get these values from: InfinityFree Panel → MySQL Databases
 *
 * DB_HOST  : shown as "Server" in the panel  (e.g. sql123.infinityfree.com)
 * DB_NAME  : your database name               (e.g. if0_12345678_dpr)
 * DB_USER  : your database username           (e.g. if0_12345678)
 * DB_PASS  : the password you set when creating the database
 *
 * JWT_SECRET: make this a long random string — keep it private.
 */

define('DB_HOST',    'sql206.infinityfree.com');   // ← change this
define('DB_NAME',    'if0_41232386_DPR');           // ← change this
define('DB_USER',    'if0_41232386');               // ← change this
define('DB_PASS',    'Sonu964585');      // ← change this

define('JWT_SECRET', 'x9FvT3kLm8QpR2zY7aNc4Ws6Ud1Gh5JkL0bV');
define('JWT_EXPIRY',  60 * 60 * 24 * 7);           // 7 days in seconds
