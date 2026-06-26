use pyo3::exceptions::PyValueError;
use pyo3::prelude::*;
use pyo3::types::PyBytes;

fn to_py_error(error: gid128::Gid128Error) -> PyErr {
    PyValueError::new_err(error.to_string())
}

#[pyfunction]
fn gid() -> PyResult<String> {
    gid128::gid().map(|id| id.to_string()).map_err(to_py_error)
}

#[pyfunction]
fn gid_bytes(py: Python<'_>) -> PyResult<Py<PyBytes>> {
    let id = gid128::gid().map_err(to_py_error)?;
    Ok(PyBytes::new(py, &id.to_bytes()).unbind())
}

#[pyfunction]
fn gid_bytes_batch(py: Python<'_>, count: usize) -> PyResult<Vec<Py<PyBytes>>> {
    if count == 0 || count > 65_536 {
        return Err(PyValueError::new_err(
            "GID-128 batch count must be between 1 and 65536",
        ));
    }

    let mut ids = Vec::with_capacity(count);
    for _ in 0..count {
        let id = gid128::gid().map_err(to_py_error)?;
        ids.push(PyBytes::new(py, &id.to_bytes()).unbind());
    }
    Ok(ids)
}

#[pyfunction]
fn parse(py: Python<'_>, text: &str) -> PyResult<Py<PyBytes>> {
    let id = gid128::parse(text).map_err(to_py_error)?;
    Ok(PyBytes::new(py, &id.to_bytes()).unbind())
}

#[pyfunction]
fn from_bytes(bytes: &[u8]) -> PyResult<String> {
    gid128::from_bytes(bytes)
        .map(|id| id.to_string())
        .map_err(to_py_error)
}

#[pyfunction]
fn from_hex(hex: &str) -> PyResult<String> {
    gid128::from_hex(hex)
        .map(|id| id.to_string())
        .map_err(to_py_error)
}

#[pyfunction]
fn timestamp_ms(text: &str) -> PyResult<u64> {
    gid128::parse(text)
        .map(|id| id.timestamp_ms())
        .map_err(to_py_error)
}

#[pyfunction]
fn validate(text: &str) -> bool {
    gid128::validate(text)
}

#[pyfunction]
fn public_encode(text: &str, key: &[u8]) -> PyResult<String> {
    let id = gid128::parse(text).map_err(to_py_error)?;
    gid128::public_encode(id, key).map_err(to_py_error)
}

#[pyfunction]
fn public_decode(text: &str, key: &[u8]) -> PyResult<String> {
    gid128::public_decode(text, key)
        .map(|id| id.to_string())
        .map_err(to_py_error)
}

#[pymodule]
fn _native(module: &Bound<'_, PyModule>) -> PyResult<()> {
    module.add_function(wrap_pyfunction!(gid, module)?)?;
    module.add_function(wrap_pyfunction!(gid_bytes, module)?)?;
    module.add_function(wrap_pyfunction!(gid_bytes_batch, module)?)?;
    module.add_function(wrap_pyfunction!(parse, module)?)?;
    module.add_function(wrap_pyfunction!(from_bytes, module)?)?;
    module.add_function(wrap_pyfunction!(from_hex, module)?)?;
    module.add_function(wrap_pyfunction!(timestamp_ms, module)?)?;
    module.add_function(wrap_pyfunction!(validate, module)?)?;
    module.add_function(wrap_pyfunction!(public_encode, module)?)?;
    module.add_function(wrap_pyfunction!(public_decode, module)?)?;
    Ok(())
}
