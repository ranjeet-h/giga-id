use gid128::{from_bytes, gid, parse, BYTE_LENGTH, TEXT_LENGTH};
use std::ffi::CStr;
use std::os::raw::c_char;
use std::ptr;

pub const GID128_OK: i32 = 0;
pub const GID128_ERR_NULL: i32 = 1;
pub const GID128_ERR_INVALID: i32 = 2;

#[no_mangle]
pub extern "C" fn gid128_new(out: *mut u8) -> i32 {
    if out.is_null() {
        return GID128_ERR_NULL;
    }
    match gid() {
        Ok(id) => {
            unsafe { ptr::copy_nonoverlapping(id.as_bytes().as_ptr(), out, BYTE_LENGTH) };
            GID128_OK
        }
        Err(_) => GID128_ERR_INVALID,
    }
}

#[no_mangle]
pub extern "C" fn gid128_parse(text: *const c_char, out: *mut u8) -> i32 {
    if text.is_null() || out.is_null() {
        return GID128_ERR_NULL;
    }
    let text = unsafe { CStr::from_ptr(text) };
    let Ok(text) = text.to_str() else {
        return GID128_ERR_INVALID;
    };
    match parse(text) {
        Ok(id) => {
            unsafe { ptr::copy_nonoverlapping(id.as_bytes().as_ptr(), out, BYTE_LENGTH) };
            GID128_OK
        }
        Err(_) => GID128_ERR_INVALID,
    }
}

#[no_mangle]
pub extern "C" fn gid128_format(bytes: *const u8, out: *mut c_char) -> i32 {
    if bytes.is_null() || out.is_null() {
        return GID128_ERR_NULL;
    }
    let bytes = unsafe { std::slice::from_raw_parts(bytes, BYTE_LENGTH) };
    match from_bytes(bytes) {
        Ok(id) => {
            let text = id.to_string();
            unsafe {
                ptr::copy_nonoverlapping(text.as_ptr() as *const c_char, out, TEXT_LENGTH);
                *out.add(TEXT_LENGTH) = 0;
            }
            GID128_OK
        }
        Err(_) => GID128_ERR_INVALID,
    }
}
