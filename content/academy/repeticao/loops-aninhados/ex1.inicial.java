import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int linhas = sc.nextInt();
        int colunas = sc.nextInt();
        for (int l = 1; l <= linhas; l++) {
            System.out.print("*");
        }
    }
}
