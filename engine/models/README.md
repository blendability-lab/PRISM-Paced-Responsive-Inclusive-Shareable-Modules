# Voice model files

Put these two files here (they are not committed; together they are about 350 MB):

- `kokoro-v1.0.onnx`
- `voices-v1.0.bin`

Download them from the kokoro-onnx GitHub releases, tag `model-files-v1.0`:

```bash
curl -L -o models/kokoro-v1.0.onnx https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
curl -L -o models/voices-v1.0.bin  https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
```

To keep them somewhere else, set `"model_dir"` in `config.json` or the `KOKORO_MODEL_DIR` environment variable.
