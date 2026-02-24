<?php
header('Content-Type: application/json');
echo json_encode([
    'PHP_VERSION' => phpversion(),
    'REQUEST_URI' => $_SERVER['REQUEST_URI'] ?? 'N/A',
    'HTTP_AUTHORIZATION' => $_SERVER['HTTP_AUTHORIZATION'] ?? 'N/A',
    'HTTP_X_AUTHORIZATION' => $_SERVER['HTTP_X_AUTHORIZATION'] ?? 'N/A',
    'REDIRECT_HTTP_AUTHORIZATION' => $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? 'N/A',
    'HEADERS' => function_exists('getallheaders') ? getallheaders() : 'getallheaders() not available'
], JSON_PRETTY_PRINT);
