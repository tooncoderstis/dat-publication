<?php
/**
 * Render kcda.php secara offline memakai cache query PostgreSQL.
 *
 * Mode 1 (belum ada cache):
 *   php scripts/php/render.php --log
 *   -> menulis data/php-queries.json berisi semua query + parameter.
 *
 * Mode 2 (cache sudah ada):
 *   php scripts/php/render.php > data/php-output.html
 *   -> menjalankan kcda_db.php dengan hasil query dari data/php-cache.json.
 */

$root = dirname(__DIR__, 2);
$cacheFile = $root . '/data/php-cache.json';
$logFile = $root . '/data/php-queries.json';
$logMode = in_array('--log', $argv ?? [], true);

$GLOBALS['__pg_cache'] = [];
$GLOBALS['__pg_log'] = [];

if (!$logMode && file_exists($cacheFile)) {
    $GLOBALS['__pg_cache'] = json_decode(file_get_contents($cacheFile), true) ?: [];
}

function pg_key(string $sql, Array $params): string {
    $norm = [];
    foreach ($params as $k => $v) {
        if ($v instanceof DateTimeInterface) {
            $norm[$k] = $v->format('Y-m-d H:i:s');
        } elseif (is_bool($v)) {
            $norm[$k] = $v ? 't' : 'f';
        } elseif ($v === null) {
            $norm[$k] = null;
        } else {
            $norm[$k] = (string) $v;
        }
    }
    if (array_keys($norm) !== range(0, count($norm) - 1)) {
        ksort($norm);
    }
    return sha1($sql . "\0" . json_encode($norm));
}

class PgShim {
    public function __construct($dsn = '', $user = '', $pass = '', $options = []) {}
    public function setAttribute($k, $v) { return true; }
    public function getAttribute($k) { return null; }
    public function query($sql) {
        $stmt = new PgShimStmt($sql, []);
        $stmt->execute([]);
        return $stmt;
    }
    public function prepare($sql) { return new PgShimStmt($sql, []); }
    public function quote($s) { return "'" . str_replace("'", "''", $s) . "'"; }
    public function lastInsertId() { return null; }
    public function beginTransaction() { return true; }
    public function commit() { return true; }
    public function rollBack() { return true; }
}

class PgShimStmt {
    private string $sql;
    private array $rows = [];
    private int $pos = 0;
    private $error = null;

    public function __construct(string $sql, array $params = []) {
        $this->sql = $sql;
    }

    public function execute($params = null): bool {
        if ($params === null) $params = [];
        $key = pg_key($this->sql, $params);
        $cache = $GLOBALS['__pg_cache'];

        if (!array_key_exists($key, $cache)) {
            $GLOBALS['__pg_log'][$key] = ['sql' => $this->sql, 'params' => $params];
            $this->rows = [];
            return true;
        }

        $entry = $cache[$key];
        if (!empty($entry['error'])) {
            throw new PDOException($entry['error']);
        }
        $this->rows = $entry['rows'] ?? [];
        return true;
    }

    public function fetch($mode = null) {
        if (!isset($this->rows[$this->pos])) return false;
        return $this->rows[$this->pos++];
    }

    public function fetchAll($mode = null) {
        $out = array_slice($this->rows, $this->pos);
        $this->pos = count($this->rows);
        return $out;
    }

    public function fetchColumn($col = 0) {
        if (!isset($this->rows[$this->pos])) return false;
        $row = $this->rows[$this->pos++];
        $vals = array_values($row);
        return $vals[$col] ?? false;
    }

    public function rowCount() { return count($this->rows); }
    public function closeCursor() { return true; }
    public function setFetchMode($mode, ...$args) { return true; }
    public function bindValue($p, $v, $t = null) { return true; }
    public function bindParam($p, &$v, $t = null) { return true; }
}

register_shutdown_function(function () use ($logMode, $logFile) {
    if ($logMode) {
        $dir = dirname($logFile);
        if (!is_dir($dir)) mkdir($dir, 0777, true);
        file_put_contents($logFile, json_encode($GLOBALS['__pg_log'], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
        fwrite(STDERR, 'Logged ' . count($GLOBALS['__pg_log']) . " queries -> $logFile\n");
    }
});

$args = array_values(array_filter(array_slice($argv ?? [], 1), fn($a) => substr($a, 0, 2) !== '--'));
$idKec = $args[0] ?? '1709030';
$tahun = $args[1] ?? '2025';
$_GET['id_kecamatan'] = $idKec;
$_GET['tahun_akhir'] = $tahun;

require __DIR__ . '/kcda_db.php';
