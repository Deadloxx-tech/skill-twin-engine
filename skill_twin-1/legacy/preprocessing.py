import pandas as pd

# Load raw dataset
df = pd.read_csv('JobsDatasetProcessed.csv')

print("Original columns:", df.columns)

# Rename columns to standard names
df.rename(columns={
    "IT Skills": "skills"
}, inplace=True)

# Keep only required columns
df = df[["Job Title", "skills"]]

# Drop missing values
df.dropna(inplace=True)

# Normalize text
df["Job Title"] = df["Job Title"].str.lower()
df["skills"] = df["skills"].str.lower()

# Save cleaned dataset
df.to_csv('JobsDatasetProcessed.csv', index=False)

print("✅ Preprocessing completed successfully")
print("Final shape:", df.shape)
