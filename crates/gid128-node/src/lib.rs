use napi::bindgen_prelude::{Buffer, Result};
use napi_derive::napi;

fn to_napi_error(error: gid128::Gid128Error) -> napi::Error {
    napi::Error::from_reason(error.to_string())
}

#[napi]
pub fn gid() -> Result<String> {
    gid128::gid().map(|id| id.to_string()).map_err(to_napi_error)
}

#[napi(js_name = "gidBytes")]
pub fn gid_bytes() -> Result<Buffer> {
    gid128::gid()
        .map(|id| Buffer::from(id.to_bytes().to_vec()))
        .map_err(to_napi_error)
}

#[napi(js_name = "gidBytesBatch")]
pub fn gid_bytes_batch(count: u32) -> Result<Vec<Buffer>> {
    if count == 0 || count > 65_536 {
        return Err(napi::Error::from_reason(
            "GID-128 batch count must be between 1 and 65536".to_string(),
        ));
    }

    let mut ids = Vec::with_capacity(count as usize);
    for _ in 0..count {
        let id = gid128::gid().map_err(to_napi_error)?;
        ids.push(Buffer::from(id.to_bytes().to_vec()));
    }
    Ok(ids)
}

#[napi]
pub fn parse(text: String) -> Result<Buffer> {
    gid128::parse(&text)
        .map(|id| Buffer::from(id.to_bytes().to_vec()))
        .map_err(to_napi_error)
}

#[napi(js_name = "fromBytes")]
pub fn from_bytes(bytes: Buffer) -> Result<String> {
    gid128::from_bytes(&bytes)
        .map(|id| id.to_string())
        .map_err(to_napi_error)
}

#[napi(js_name = "fromHex")]
pub fn from_hex(hex: String) -> Result<String> {
    gid128::from_hex(&hex)
        .map(|id| id.to_string())
        .map_err(to_napi_error)
}

#[napi(js_name = "timestampMs")]
pub fn timestamp_ms(text: String) -> Result<i64> {
    gid128::parse(&text)
        .map(|id| id.timestamp_ms() as i64)
        .map_err(to_napi_error)
}

#[napi]
pub fn validate(text: String) -> bool {
    gid128::validate(&text)
}

#[napi(js_name = "publicEncode")]
pub fn public_encode(text: String, key: Buffer) -> Result<String> {
    let id = gid128::parse(&text).map_err(to_napi_error)?;
    gid128::public_encode(id, &key).map_err(to_napi_error)
}

#[napi(js_name = "publicDecode")]
pub fn public_decode(text: String, key: Buffer) -> Result<String> {
    gid128::public_decode(&text, &key)
        .map(|id| id.to_string())
        .map_err(to_napi_error)
}
