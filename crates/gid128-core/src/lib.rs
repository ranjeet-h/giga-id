use aes::cipher::{BlockDecrypt, BlockEncrypt, KeyInit};
use aes::Aes256;
use std::cmp::Ordering;
use std::fmt;
use std::sync::{Mutex, OnceLock};
use std::time::{SystemTime, UNIX_EPOCH};

pub const BYTE_LENGTH: usize = 16;
pub const TEXT_LENGTH: usize = 22;
pub const TIMESTAMP_LENGTH: usize = 6;
pub const TAIL_LENGTH: usize = 10;
pub const ALPHABET: &[u8; 64] =
    b"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz~";
pub const MAX_TIMESTAMP_MS: u64 = 0xFFFF_FFFF_FFFF;

static DECODE: OnceLock<[i8; 128]> = OnceLock::new();
static DEFAULT_GENERATOR: OnceLock<Mutex<Gid128Generator>> = OnceLock::new();

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Gid128Error {
    InvalidBytesLength { got: usize },
    InvalidTextLength { got: usize },
    InvalidCharacter { index: usize },
    NonCanonicalText,
    InvalidHex,
    InvalidTimestamp { value: u64 },
    InvalidTailLength { got: usize },
    InvalidIncrement { value: u64 },
    RandomFailure,
    InvalidKeyLength { got: usize },
}

impl fmt::Display for Gid128Error {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidBytesLength { got } => {
                write!(f, "GID-128 bytes must be exactly 16 bytes, got {got}")
            }
            Self::InvalidTextLength { got } => {
                write!(f, "GID-128 text must be exactly 22 characters, got {got}")
            }
            Self::InvalidCharacter { index } => {
                write!(f, "Invalid GID-128 character at index {index}")
            }
            Self::NonCanonicalText => write!(f, "GID-128 text is not canonical"),
            Self::InvalidHex => write!(f, "GID-128 hex must be exactly 32 hexadecimal characters"),
            Self::InvalidTimestamp { value } => write!(f, "Invalid timestamp_ms: {value}"),
            Self::InvalidTailLength { got } => write!(f, "Tail must be exactly 10 bytes, got {got}"),
            Self::InvalidIncrement { value } => write!(f, "Invalid tail increment: {value}"),
            Self::RandomFailure => write!(f, "Secure random source failed"),
            Self::InvalidKeyLength { got } => {
                write!(f, "GID-128 public key must be exactly 32 bytes, got {got}")
            }
        }
    }
}

impl std::error::Error for Gid128Error {}

pub type Result<T> = std::result::Result<T, Gid128Error>;

#[derive(Clone, Copy, Eq, Hash, PartialEq)]
pub struct Gid128 {
    bytes: [u8; BYTE_LENGTH],
}

impl Gid128 {
    pub fn new() -> Result<Self> {
        gid()
    }

    pub fn parse(text: &str) -> Result<Self> {
        parse(text)
    }

    pub fn from_bytes(bytes: &[u8]) -> Result<Self> {
        from_bytes(bytes)
    }

    pub fn from_hex(hex: &str) -> Result<Self> {
        from_hex(hex)
    }

    pub fn as_bytes(&self) -> &[u8; BYTE_LENGTH] {
        &self.bytes
    }

    pub fn to_bytes(self) -> [u8; BYTE_LENGTH] {
        self.bytes
    }

    pub fn to_hex(self) -> String {
        to_hex(&self.bytes)
    }

    pub fn timestamp_ms(self) -> u64 {
        timestamp_from_bytes(&self.bytes)
    }

    pub fn public_encode(self, key: &[u8]) -> Result<String> {
        public_encode(self, key)
    }
}

impl Ord for Gid128 {
    fn cmp(&self, other: &Self) -> Ordering {
        self.bytes.cmp(&other.bytes)
    }
}

impl PartialOrd for Gid128 {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> {
        Some(self.cmp(other))
    }
}

impl fmt::Debug for Gid128 {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.debug_tuple("Gid128").field(&self.to_string()).finish()
    }
}

impl fmt::Display for Gid128 {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&encode_base64sort(&self.bytes))
    }
}

pub fn gid() -> Result<Gid128> {
    let generator = DEFAULT_GENERATOR.get_or_init(|| Mutex::new(Gid128Generator::default()));
    let mut guard = generator.lock().expect("gid128 default generator mutex poisoned");
    guard.generate()
}

pub fn parse(text: &str) -> Result<Gid128> {
    Ok(Gid128 {
        bytes: decode_base64sort(text)?,
    })
}

pub fn from_bytes(bytes: &[u8]) -> Result<Gid128> {
    let bytes = copy_bytes16(bytes)?;
    Ok(Gid128 { bytes })
}

pub fn from_hex(hex: &str) -> Result<Gid128> {
    if hex.len() != 32 || !hex.bytes().all(|byte| byte.is_ascii_hexdigit()) {
        return Err(Gid128Error::InvalidHex);
    }

    let mut out = [0u8; BYTE_LENGTH];
    for (index, chunk) in hex.as_bytes().chunks_exact(2).enumerate() {
        out[index] = (hex_value(chunk[0])? << 4) | hex_value(chunk[1])?;
    }
    Ok(Gid128 { bytes: out })
}

pub fn validate(text: &str) -> bool {
    decode_base64sort(text).is_ok()
}

pub fn timestamp_from_bytes(bytes: &[u8]) -> u64 {
    let mut value = 0u64;
    for byte in bytes.iter().take(TIMESTAMP_LENGTH) {
        value = (value << 8) | u64::from(*byte);
    }
    value
}

pub fn pack(timestamp_ms: u64, tail: &[u8]) -> Result<Gid128> {
    if timestamp_ms > MAX_TIMESTAMP_MS {
        return Err(Gid128Error::InvalidTimestamp {
            value: timestamp_ms,
        });
    }
    if tail.len() != TAIL_LENGTH {
        return Err(Gid128Error::InvalidTailLength { got: tail.len() });
    }

    let mut bytes = [0u8; BYTE_LENGTH];
    write_timestamp(&mut bytes, timestamp_ms);
    bytes[TIMESTAMP_LENGTH..].copy_from_slice(tail);
    Ok(Gid128 { bytes })
}

pub fn encode_base64sort(bytes: &[u8]) -> String {
    assert_eq!(bytes.len(), BYTE_LENGTH);

    let mut out = String::with_capacity(TEXT_LENGTH);
    let mut buffer = 0u32;
    let mut bits = 0u8;

    for byte in bytes {
        buffer = (buffer << 8) | u32::from(*byte);
        bits += 8;

        while bits >= 6 {
            bits -= 6;
            out.push(ALPHABET[((buffer >> bits) & 0x3f) as usize] as char);
        }
    }

    if bits > 0 {
        out.push(ALPHABET[((buffer << (6 - bits)) & 0x3f) as usize] as char);
    }

    out
}

pub fn decode_base64sort(text: &str) -> Result<[u8; BYTE_LENGTH]> {
    if text.len() != TEXT_LENGTH {
        return Err(Gid128Error::InvalidTextLength { got: text.len() });
    }

    let decode = DECODE.get_or_init(make_decode);
    let mut out = [0u8; BYTE_LENGTH];
    let mut out_index = 0usize;
    let mut buffer = 0u32;
    let mut bits = 0u8;

    for (index, byte) in text.bytes().enumerate() {
        let value = if byte < 128 { decode[byte as usize] } else { -1 };
        if value < 0 {
            return Err(Gid128Error::InvalidCharacter { index });
        }
        let value = value as u32;

        if index == TEXT_LENGTH - 1 && (value & 0x0f) != 0 {
            return Err(Gid128Error::NonCanonicalText);
        }

        buffer = (buffer << 6) | value;
        bits += 6;

        while bits >= 8 {
            bits -= 8;
            if out_index < BYTE_LENGTH {
                out[out_index] = ((buffer >> bits) & 0xff) as u8;
                out_index += 1;
            }
        }
    }

    Ok(out)
}

pub fn public_encode(id: Gid128, key: &[u8]) -> Result<String> {
    let key = copy_key32(key)?;
    let cipher = Aes256::new_from_slice(&key).expect("32-byte AES-256 key");
    let mut block = id.bytes.into();
    cipher.encrypt_block(&mut block);
    Ok(encode_base64sort(&block))
}

pub fn public_decode(text: &str, key: &[u8]) -> Result<Gid128> {
    let key = copy_key32(key)?;
    let cipher = Aes256::new_from_slice(&key).expect("32-byte AES-256 key");
    let mut block = decode_base64sort(text)?.into();
    cipher.decrypt_block(&mut block);
    Ok(Gid128 { bytes: block.into() })
}

#[derive(Debug, Clone)]
pub struct Gid128Generator {
    last_ms: i128,
    last_tail: [u8; TAIL_LENGTH],
}

impl Default for Gid128Generator {
    fn default() -> Self {
        Self {
            last_ms: -1,
            last_tail: [0; TAIL_LENGTH],
        }
    }
}

impl Gid128Generator {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn next(&mut self) -> Result<Gid128> {
        self.generate()
    }

    pub fn generate(&mut self) -> Result<Gid128> {
        self.new_with(now_ms, random_tail, random_positive_increment, wait_next_ms)
    }

    pub fn new_with(
        &mut self,
        mut now_ms: impl FnMut() -> u64,
        mut random_tail: impl FnMut() -> Result<[u8; TAIL_LENGTH]>,
        mut random_increment: impl FnMut() -> u32,
        mut wait_next_ms: impl FnMut(u64) -> u64,
    ) -> Result<Gid128> {
        let now = normalize_timestamp(now_ms())?;
        let last_ms = self.last_ms.max(0) as u64;

        if self.last_ms < 0 || now > last_ms {
            self.last_ms = i128::from(now);
            self.last_tail = random_tail()?;
            return pack(now, &self.last_tail);
        }

        if !increment_tail(&mut self.last_tail, random_increment())? {
            let next_ms = normalize_timestamp(wait_next_ms(last_ms))?;
            let selected_ms = next_ms.max(last_ms + 1);
            self.last_ms = i128::from(selected_ms);
            self.last_tail = random_tail()?;
        }

        pack(self.last_ms as u64, &self.last_tail)
    }
}

fn copy_bytes16(bytes: &[u8]) -> Result<[u8; BYTE_LENGTH]> {
    if bytes.len() != BYTE_LENGTH {
        return Err(Gid128Error::InvalidBytesLength { got: bytes.len() });
    }
    let mut out = [0u8; BYTE_LENGTH];
    out.copy_from_slice(bytes);
    Ok(out)
}

fn copy_key32(key: &[u8]) -> Result<[u8; 32]> {
    if key.len() != 32 {
        return Err(Gid128Error::InvalidKeyLength { got: key.len() });
    }
    let mut out = [0u8; 32];
    out.copy_from_slice(key);
    Ok(out)
}

fn normalize_timestamp(value: u64) -> Result<u64> {
    if value > MAX_TIMESTAMP_MS {
        return Err(Gid128Error::InvalidTimestamp { value });
    }
    Ok(value)
}

fn write_timestamp(bytes: &mut [u8; BYTE_LENGTH], timestamp_ms: u64) {
    bytes[0] = ((timestamp_ms >> 40) & 0xff) as u8;
    bytes[1] = ((timestamp_ms >> 32) & 0xff) as u8;
    bytes[2] = ((timestamp_ms >> 24) & 0xff) as u8;
    bytes[3] = ((timestamp_ms >> 16) & 0xff) as u8;
    bytes[4] = ((timestamp_ms >> 8) & 0xff) as u8;
    bytes[5] = (timestamp_ms & 0xff) as u8;
}

fn increment_tail(tail: &mut [u8; TAIL_LENGTH], increment: u32) -> Result<bool> {
    if increment == 0 {
        return Err(Gid128Error::InvalidIncrement { value: 0 });
    }

    let mut carry = increment as u64;
    for byte in tail.iter_mut().rev() {
        let next = u64::from(*byte) + (carry & 0xff);
        *byte = (next & 0xff) as u8;
        carry = (carry >> 8) + (next >> 8);
        if carry == 0 {
            return Ok(true);
        }
    }

    Ok(false)
}

fn random_tail() -> Result<[u8; TAIL_LENGTH]> {
    let mut tail = [0u8; TAIL_LENGTH];
    getrandom::getrandom(&mut tail).map_err(|_| Gid128Error::RandomFailure)?;
    Ok(tail)
}

fn random_positive_increment() -> u32 {
    let mut bytes = [0u8; 4];
    if getrandom::getrandom(&mut bytes).is_err() {
        return 1;
    }
    u32::from_be_bytes(bytes).max(1)
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis()
        .min(u128::from(MAX_TIMESTAMP_MS)) as u64
}

fn wait_next_ms(last_ms: u64) -> u64 {
    let mut now = now_ms();
    while now <= last_ms {
        now = now_ms();
    }
    now
}

fn make_decode() -> [i8; 128] {
    let mut decode = [-1i8; 128];
    for (index, byte) in ALPHABET.iter().enumerate() {
        decode[*byte as usize] = index as i8;
    }
    decode
}

fn hex_value(byte: u8) -> Result<u8> {
    match byte {
        b'0'..=b'9' => Ok(byte - b'0'),
        b'a'..=b'f' => Ok(byte - b'a' + 10),
        b'A'..=b'F' => Ok(byte - b'A' + 10),
        _ => Err(Gid128Error::InvalidHex),
    }
}

fn to_hex(bytes: &[u8; BYTE_LENGTH]) -> String {
    const HEX: &[u8; 16] = b"0123456789abcdef";
    let mut out = String::with_capacity(32);
    for byte in bytes {
        out.push(HEX[(byte >> 4) as usize] as char);
        out.push(HEX[(byte & 0x0f) as usize] as char);
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::Value;

    fn vectors() -> Value {
        serde_json::from_str(include_str!("../../../spec/test-vectors.json")).unwrap()
    }

    #[test]
    fn matches_valid_vectors() {
        let vectors = vectors();
        assert_eq!(vectors["alphabet"].as_str().unwrap().as_bytes(), ALPHABET);

        for vector in vectors["valid"].as_array().unwrap() {
            let id = from_hex(vector["hex"].as_str().unwrap()).unwrap();
            assert_eq!(id.to_string(), vector["text"].as_str().unwrap());
            assert_eq!(id.to_hex(), vector["hex"].as_str().unwrap());
            assert_eq!(id.timestamp_ms(), vector["timestampMs"].as_u64().unwrap());
            assert_eq!(
                parse(vector["text"].as_str().unwrap()).unwrap().to_bytes(),
                id.to_bytes()
            );
        }
    }

    #[test]
    fn rejects_invalid_text_vectors() {
        for text in vectors()["invalidText"].as_array().unwrap() {
            assert!(parse(text.as_str().unwrap()).is_err());
        }
    }

    #[test]
    fn binary_sort_matches_expected_order() {
        let ids = vectors()["sortOrder"]
            .as_array()
            .unwrap()
            .iter()
            .map(|value| from_hex(value.as_str().unwrap()).unwrap())
            .collect::<Vec<_>>();

        let mut sorted = ids.clone();
        sorted.sort();

        assert_eq!(sorted, ids);
    }

    #[test]
    fn public_token_matches_vector() {
        let vectors = vectors();
        let data = &vectors["publicToken"];
        let id = from_hex(data["hex"].as_str().unwrap()).unwrap();
        let key = hex_to_vec(data["keyHex"].as_str().unwrap());
        let token = public_encode(id, &key).unwrap();

        assert_eq!(token, data["token"].as_str().unwrap());
        assert_eq!(public_decode(&token, &key).unwrap(), id);
    }

    #[test]
    fn generator_matches_rollback_and_overflow_vectors() {
        let vectors = vectors();
        let rollback = &vectors["clockRollback"];
        let mut times = rollback["times"]
            .as_array()
            .unwrap()
            .iter()
            .map(|value| value.as_u64().unwrap())
            .collect::<Vec<_>>();
        times.reverse();
        let tail = hex_to_vec(rollback["tailHex"].as_str().unwrap());
        let mut tail_bytes = [0u8; TAIL_LENGTH];
        tail_bytes.copy_from_slice(&tail);
        let increment = rollback["increment"].as_u64().unwrap() as u32;
        let mut generator = Gid128Generator::new();

        let actual = (0..3)
            .map(|_| {
                generator
                    .new_with(
                        || times.pop().unwrap_or(rollback["times"][2].as_u64().unwrap()),
                        || Ok(tail_bytes),
                        || increment,
                        |_| unreachable!(),
                    )
                    .unwrap()
                    .to_hex()
            })
            .collect::<Vec<_>>();
        let expected = rollback["expectedHex"]
            .as_array()
            .unwrap()
            .iter()
            .map(|value| value.as_str().unwrap().to_string())
            .collect::<Vec<_>>();
        assert_eq!(actual, expected);

        let overflow = &vectors["overflow"];
        let mut first = true;
        let first_tail = hex_to_vec(overflow["firstTailHex"].as_str().unwrap());
        let mut first_tail_bytes = [0u8; TAIL_LENGTH];
        first_tail_bytes.copy_from_slice(&first_tail);
        let mut generator = Gid128Generator::new();
        let actual = (0..2)
            .map(|_| {
                generator
                    .new_with(
                        || overflow["time"].as_u64().unwrap(),
                        || {
                            if first {
                                first = false;
                                Ok(first_tail_bytes)
                            } else {
                                Ok([0u8; TAIL_LENGTH])
                            }
                        },
                        || overflow["increment"].as_u64().unwrap() as u32,
                        |_| overflow["waitTime"].as_u64().unwrap(),
                    )
                    .unwrap()
                    .to_hex()
            })
            .collect::<Vec<_>>();
        let expected = overflow["expectedHex"]
            .as_array()
            .unwrap()
            .iter()
            .map(|value| value.as_str().unwrap().to_string())
            .collect::<Vec<_>>();
        assert_eq!(actual, expected);
    }

    #[test]
    fn reduced_tail_space_exhaustively_proves_monotonic_overflow_shape() {
        let mut seen = std::collections::HashSet::new();
        let mut previous: Option<Gid128> = None;

        for raw in 0u32..=0xffff {
            let tail = reduced_tail(raw);
            let id = pack(7, &tail).unwrap();
            assert!(seen.insert(id.to_bytes()), "duplicate reduced tail id {raw}");
            if let Some(previous) = previous {
                assert!(previous < id, "reduced tail ids must be strictly increasing");
            }
            previous = Some(id);
        }

        let before_overflow = pack(7, &reduced_tail(0xffff)).unwrap();
        let after_overflow = pack(8, &reduced_tail(0)).unwrap();
        assert!(before_overflow < after_overflow);
    }

    fn reduced_tail(value: u32) -> [u8; TAIL_LENGTH] {
        let mut tail = [0u8; TAIL_LENGTH];
        tail[8] = (value >> 8) as u8;
        tail[9] = value as u8;
        tail
    }

    fn hex_to_vec(hex: &str) -> Vec<u8> {
        hex.as_bytes()
            .chunks_exact(2)
            .map(|chunk| (hex_value(chunk[0]).unwrap() << 4) | hex_value(chunk[1]).unwrap())
            .collect()
    }
}
